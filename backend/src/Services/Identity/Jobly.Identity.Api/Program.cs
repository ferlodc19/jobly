using System.Security.Cryptography;
using System.Net.Mail;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.HttpOverrides;
using Jobly.Identity.Api.Services;
using MySqlConnector;

var builder = WebApplication.CreateBuilder(args);
var connectionString = builder.Configuration.GetConnectionString("Default");
const string sessionCookieName = "jobly_session";
var secureSessionCookie = !builder.Environment.IsDevelopment();
const string privacyNoticeVersion = "2026-11-30";
const string termsVersion = "2026-11-30";
var sessionLifetime = TimeSpan.FromDays(7);
var resetTokenLifetime = TimeSpan.FromMinutes(20);

builder.Services.Configure<PasswordHasherOptions>(options =>
{
    options.CompatibilityMode = PasswordHasherCompatibilityMode.IdentityV3;
    options.IterationCount = 210_000;
});
builder.Services.AddScoped<IPasswordHasher<Account>, PasswordHasher<Account>>();
builder.Services.AddTransient<IPasswordResetEmailSender, SmtpPasswordResetEmailSender>();
builder.Services.Configure<ForwardedHeadersOptions>(options =>
{
    options.ForwardedHeaders = ForwardedHeaders.XForwardedFor | ForwardedHeaders.XForwardedProto;
    options.KnownProxies.Clear();
    options.KnownIPNetworks.Clear();
});

var app = builder.Build();
app.UseForwardedHeaders();

await SeedModeratorAccountAsync(
    connectionString,
    builder.Configuration["SeedAccounts:ModeratorEmail"],
    builder.Configuration["SeedAccounts:ModeratorPassword"],
    app.Services);

app.MapGet("/health", () => Results.Ok(new { service = "Identity", status = "ok" }));

app.MapGet("/internal/identity/users/{userId}/contact", async (string userId, HttpContext context, CancellationToken cancellationToken) =>
{
    var trustedId = TrustedUserId(context);
    if (trustedId is null || !string.Equals(trustedId, userId, StringComparison.Ordinal))
        return Results.Json(new ApiError("unauthenticated", "No se pudo validar el usuario.", new Dictionary<string, string>()), statusCode: StatusCodes.Status401Unauthorized);
    try
    {
        await using var connection = await OpenConnectionAsync(connectionString, cancellationToken);
        await using var command = new MySqlCommand("SELECT correo FROM usuarios WHERE id=@userId LIMIT 1", connection);
        command.Parameters.AddWithValue("@userId", userId);
        var email = Convert.ToString(await command.ExecuteScalarAsync(cancellationToken));
        if (string.IsNullOrWhiteSpace(email)) return Results.NotFound();
        return Results.Ok(new InternalContact(email));
    }
    catch (MySqlException) { return StorageUnavailable("No se pudo consultar el contacto del usuario."); }
    catch (InvalidOperationException) { return StorageUnavailable("No se pudo consultar el contacto del usuario."); }
});

var api = app.MapGroup("/api/identity");
api.MapGet("/ping", () => Results.Ok(new { service = "Identity", message = "pong" }));

api.MapGet("/cv", async (HttpContext httpContext, CancellationToken cancellationToken) =>
{
    var userId = TrustedUserId(httpContext);
    if (userId is null) return InvalidSession();
    try
    {
        await using var connection = await OpenConnectionAsync(connectionString, cancellationToken);
        await using var command = new MySqlCommand("""
            SELECT u.nombre AS full_name, u.correo, c.titular, c.resumen, c.ubicacion, c.telefono,
                   c.habilidades, c.experiencia, c.educacion, c.actualizado_en
            FROM usuarios u LEFT JOIN curriculos c ON c.usuario_id = u.id
            WHERE u.id = @userId LIMIT 1
            """, connection);
        command.Parameters.AddWithValue("@userId", userId);
        await using var reader = await command.ExecuteReaderAsync(System.Data.CommandBehavior.SingleRow, cancellationToken);
        if (!await reader.ReadAsync(cancellationToken)) return InvalidSession();
        if (reader.IsDBNull(reader.GetOrdinal("titular")))
            return Results.Json(new ApiError("CV_NOT_FOUND", "Aún no has creado tu CV.", new Dictionary<string, string>()), statusCode: StatusCodes.Status404NotFound);
        return Results.Ok(new CvProfileDto(
            reader.IsDBNull(reader.GetOrdinal("full_name")) ? string.Empty : reader.GetString("full_name"),
            reader.GetString("correo"),
            reader.GetString("titular"),
            reader.IsDBNull(reader.GetOrdinal("resumen")) ? string.Empty : reader.GetString("resumen"),
            reader.IsDBNull(reader.GetOrdinal("ubicacion")) ? null : reader.GetString("ubicacion"),
            reader.IsDBNull(reader.GetOrdinal("telefono")) ? null : reader.GetString("telefono"),
            ReadJson<string[]>(reader, "habilidades"), ReadJson<CvExperience[]>(reader, "experiencia"),
            ReadJson<CvEducation[]>(reader, "educacion"),
            DateTime.SpecifyKind(reader.GetDateTime("actualizado_en"), DateTimeKind.Utc).ToString("O")));
    }
    catch (MySqlException) { return StorageUnavailable("No se pudo consultar tu CV. Intenta de nuevo más tarde."); }
    catch (InvalidOperationException) { return StorageUnavailable("No se pudo consultar tu CV. Intenta de nuevo más tarde."); }
    catch (System.Text.Json.JsonException) { return StorageUnavailable("No se pudo leer el CV guardado. Intenta de nuevo más tarde."); }
});

api.MapGet("/role", async (HttpContext context, CancellationToken cancellationToken) =>
{
    var userId = TrustedUserId(context);
    if (userId is null) return InvalidSession();
    try
    {
        await using var connection = await OpenConnectionAsync(connectionString, cancellationToken);
        await using var command = new MySqlCommand("SELECT rol FROM usuarios WHERE id=@userId LIMIT 1", connection);
        command.Parameters.AddWithValue("@userId", userId);
        var role = await command.ExecuteScalarAsync(cancellationToken);
        return role is null ? InvalidSession() : Results.Ok(new { role = Convert.ToString(role) ?? "user" });
    }
    catch (MySqlException) { return StorageUnavailable("No se pudo consultar el rol de la cuenta."); }
    catch (InvalidOperationException) { return StorageUnavailable("No se pudo consultar el rol de la cuenta."); }
});

api.MapPut("/cv", async (CvProfileRequest request, HttpContext httpContext, CancellationToken cancellationToken) =>
{
    var userId = TrustedUserId(httpContext);
    if (userId is null) return InvalidSession();
    var errors = ValidateCv(request);
    if (errors.Count > 0) return ValidationFailure(errors);
    var skills = request.Skills!.Select(value => value.Trim()).Where(value => value.Length > 0).Distinct(StringComparer.OrdinalIgnoreCase).Take(30).ToArray();
    var experience = request.Experience!.Select(item => new CvExperience(item.Position!.Trim(), item.Company!.Trim(), Clean(item.Location), item.Start!.Trim(), Clean(item.End), item.Current, Clean(item.Description))).ToArray();
    var education = request.Education!.Select(item => new CvEducation(item.Institution!.Trim(), item.Program!.Trim(), item.Start!.Trim(), Clean(item.End), Clean(item.Description))).ToArray();
    try
    {
        await using var connection = await OpenConnectionAsync(connectionString, cancellationToken);
        await using var command = new MySqlCommand("""
            INSERT INTO curriculos (usuario_id, titular, resumen, ubicacion, telefono, habilidades, experiencia, educacion)
            VALUES (@userId, @title, @summary, @location, @phone, @skills, @experience, @education)
            ON DUPLICATE KEY UPDATE titular=VALUES(titular), resumen=VALUES(resumen), ubicacion=VALUES(ubicacion),
                telefono=VALUES(telefono), habilidades=VALUES(habilidades), experiencia=VALUES(experiencia), educacion=VALUES(educacion)
            """, connection);
        command.Parameters.AddWithValue("@userId", userId);
        command.Parameters.AddWithValue("@title", request.Title!.Trim());
        command.Parameters.AddWithValue("@summary", (object?)Clean(request.Summary) ?? DBNull.Value);
        command.Parameters.AddWithValue("@location", (object?)Clean(request.Location) ?? DBNull.Value);
        command.Parameters.AddWithValue("@phone", (object?)Clean(request.Phone) ?? DBNull.Value);
        command.Parameters.AddWithValue("@skills", System.Text.Json.JsonSerializer.Serialize(skills));
        command.Parameters.AddWithValue("@experience", System.Text.Json.JsonSerializer.Serialize(experience));
        command.Parameters.AddWithValue("@education", System.Text.Json.JsonSerializer.Serialize(education));
        await command.ExecuteNonQueryAsync(cancellationToken);
        await using var accountCommand = new MySqlCommand("SELECT nombre, correo FROM usuarios WHERE id=@userId LIMIT 1", connection);
        accountCommand.Parameters.AddWithValue("@userId", userId);
        await using var accountReader = await accountCommand.ExecuteReaderAsync(System.Data.CommandBehavior.SingleRow, cancellationToken);
        if (!await accountReader.ReadAsync(cancellationToken)) return InvalidSession();
        return Results.Ok(new CvProfileDto(
            accountReader.IsDBNull(accountReader.GetOrdinal("nombre")) ? string.Empty : accountReader.GetString("nombre"),
            accountReader.GetString("correo"), request.Title!.Trim(), Clean(request.Summary) ?? string.Empty,
            Clean(request.Location), Clean(request.Phone), skills, experience, education, DateTime.UtcNow.ToString("O")));
    }
    catch (MySqlException) { return StorageUnavailable("No se pudo guardar tu CV. Intenta de nuevo más tarde."); }
    catch (InvalidOperationException) { return StorageUnavailable("No se pudo guardar tu CV. Intenta de nuevo más tarde."); }
});

api.MapPost("/register", async (
    RegisterRequest request,
    IPasswordHasher<Account> passwordHasher,
    HttpContext httpContext,
    ILogger<Program> logger,
    CancellationToken cancellationToken) =>
{
    var errors = ValidateRegistration(request);
    if (errors.Count > 0)
    {
        return ValidationFailure(errors);
    }

    var email = NormalizeEmail(request.Email!);
    var account = new Account(Guid.NewGuid().ToString(), email, request.Name!.Trim());
    account.PasswordHash = passwordHasher.HashPassword(account, request.Password!);

    try
    {
        await using var connection = await OpenConnectionAsync(connectionString, cancellationToken);
        await using var transaction = await connection.BeginTransactionAsync(cancellationToken);
        await using var command = new MySqlCommand(
            "INSERT INTO usuarios (id, correo, nombre, hash_contrasena, aviso_privacidad_version, terminos_version, consentimiento_legal_en) " +
            "VALUES (@id, @email, @name, @passwordHash, @privacyVersion, @termsVersion, @consentAt)",
            connection,
            transaction);
        command.Parameters.AddWithValue("@id", account.Id);
        command.Parameters.AddWithValue("@email", account.Email);
        command.Parameters.AddWithValue("@name", account.Name);
        command.Parameters.AddWithValue("@passwordHash", account.PasswordHash);
        command.Parameters.AddWithValue("@privacyVersion", privacyNoticeVersion);
        command.Parameters.AddWithValue("@termsVersion", termsVersion);
        command.Parameters.Add("@consentAt", MySqlDbType.DateTime).Value = DateTime.UtcNow;
        await command.ExecuteNonQueryAsync(cancellationToken);

        var sessionToken = await CreateSessionAsync(connection, account.Id, sessionLifetime, transaction, cancellationToken);
        await transaction.CommitAsync(cancellationToken);
        AppendSessionCookie(httpContext, sessionCookieName, sessionToken, sessionLifetime, secureSessionCookie);
        return Results.Created("/api/identity/me", ToPublicAccount(account));
    }
    catch (MySqlException exception) when (exception.Number == 1062)
    {
        return ApiFailure(
            StatusCodes.Status409Conflict,
            "email_already_registered",
            "Ya existe una cuenta con ese correo.",
            new Dictionary<string, string> { ["email"] = "Este correo ya está registrado." });
    }
    catch (MySqlException exception)
    {
        logger.LogError(
            exception,
            "MySQL error during account registration. Error number {ErrorNumber}, SQL state {SqlState}.",
            exception.Number,
            exception.SqlState);
        return ApiFailure(
            StatusCodes.Status503ServiceUnavailable,
            "identity_storage_unavailable",
            "No se pudo completar el registro. Intenta de nuevo más tarde.");
    }
});

api.MapPost("/login", async (
    LoginRequest request,
    IPasswordHasher<Account> passwordHasher,
    HttpContext httpContext,
    CancellationToken cancellationToken) =>
{
    var errors = ValidateLogin(request);
    if (errors.Count > 0)
    {
        return ValidationFailure(errors);
    }

    try
    {
        await using var connection = await OpenConnectionAsync(connectionString, cancellationToken);
        await using var command = new MySqlCommand(
            "SELECT id, correo, nombre, hash_contrasena, rol FROM usuarios WHERE correo = @email LIMIT 1",
            connection);
        command.Parameters.AddWithValue("@email", NormalizeEmail(request.Email!));

        await using var reader = await command.ExecuteReaderAsync(cancellationToken);
        if (!await reader.ReadAsync(cancellationToken))
        {
            return InvalidCredentials();
        }

        var account = new Account(
            reader.GetString("id"),
            reader.GetString("correo"),
            reader.IsDBNull(reader.GetOrdinal("nombre")) ? string.Empty : reader.GetString("nombre"))
        {
            PasswordHash = reader.IsDBNull(reader.GetOrdinal("hash_contrasena"))
                ? null
                : reader.GetString("hash_contrasena"),
            Role = reader.IsDBNull(reader.GetOrdinal("rol")) ? "user" : reader.GetString("rol"),
        };

        if (account.PasswordHash is null)
        {
            return InvalidCredentials();
        }

        var verification = passwordHasher.VerifyHashedPassword(account, account.PasswordHash, request.Password!);
        if (verification == PasswordVerificationResult.Failed)
        {
            return InvalidCredentials();
        }

        await reader.CloseAsync();
        var sessionToken = await CreateSessionAsync(connection, account.Id, sessionLifetime, null, cancellationToken);
        AppendSessionCookie(httpContext, sessionCookieName, sessionToken, sessionLifetime, secureSessionCookie);
        return Results.Ok(ToPublicAccount(account));
    }
    catch (MySqlException)
    {
        return ApiFailure(
            StatusCodes.Status503ServiceUnavailable,
            "identity_storage_unavailable",
            "No se pudo iniciar sesión. Intenta de nuevo más tarde.");
    }
});

api.MapGet("/me", async (HttpContext httpContext, CancellationToken cancellationToken) =>
{
    if (!httpContext.Request.Cookies.TryGetValue(sessionCookieName, out var rawToken))
    {
        return InvalidSession();
    }

    if (!TryHashSessionToken(rawToken, out var tokenHash))
    {
        DeleteSessionCookie(httpContext, sessionCookieName, secureSessionCookie);
        return InvalidSession();
    }

    try
    {
        await using var connection = await OpenConnectionAsync(connectionString, cancellationToken);
        await using var command = new MySqlCommand(
            "SELECT u.id, u.nombre, u.correo, u.rol, s.expira_en FROM sesiones_usuario s " +
            "INNER JOIN usuarios u ON u.id = s.usuario_id " +
            "WHERE s.token_hash = @tokenHash AND s.expira_en > UTC_TIMESTAMP() LIMIT 1",
            connection);
        command.Parameters.Add("@tokenHash", MySqlDbType.Binary, 32).Value = tokenHash;
        await using var reader = await command.ExecuteReaderAsync(cancellationToken);

        if (!await reader.ReadAsync(cancellationToken))
        {
            DeleteSessionCookie(httpContext, sessionCookieName, secureSessionCookie);
            return InvalidSession();
        }

        var account = new PublicAccount(
            reader.GetString("id"),
            reader.IsDBNull(reader.GetOrdinal("nombre")) ? string.Empty : reader.GetString("nombre"),
            reader.GetString("correo"),
            reader.IsDBNull(reader.GetOrdinal("rol")) ? "user" : reader.GetString("rol"));
        var expiresAt = DateTime.SpecifyKind(reader.GetDateTime("expira_en"), DateTimeKind.Utc);
        AppendSessionCookie(httpContext, sessionCookieName, rawToken, expiresAt - DateTime.UtcNow, secureSessionCookie);
        return Results.Ok(account);
    }
    catch (MySqlException)
    {
        return StorageUnavailable("No se pudo consultar la sesión. Intenta de nuevo más tarde.");
    }
});

api.MapPut("/profile", async (AccountProfileUpdateRequest request, HttpContext httpContext, CancellationToken cancellationToken) =>
{
    var userId = TrustedUserId(httpContext);
    if (userId is null) return InvalidSession();
    var errors = ValidateAccountProfileUpdate(request);
    if (errors.Count > 0) return ValidationFailure(errors);

    var name = request.Name!.Trim();
    var email = NormalizeEmail(request.Email!);
    try
    {
        await using var connection = await OpenConnectionAsync(connectionString, cancellationToken);
        await using var update = new MySqlCommand(
            "UPDATE usuarios SET nombre=@name, correo=@email WHERE id=@userId",
            connection);
        update.Parameters.AddWithValue("@name", name);
        update.Parameters.AddWithValue("@email", email);
        update.Parameters.AddWithValue("@userId", userId);
        await update.ExecuteNonQueryAsync(cancellationToken);

        await using var roleCommand = new MySqlCommand("SELECT rol FROM usuarios WHERE id=@userId LIMIT 1", connection);
        roleCommand.Parameters.AddWithValue("@userId", userId);
        var role = await roleCommand.ExecuteScalarAsync(cancellationToken);
        if (role is null) return InvalidSession();
        return Results.Ok(new PublicAccount(userId, name, email, Convert.ToString(role) ?? "user"));
    }
    catch (MySqlException exception) when (exception.Number == 1062)
    {
        return ApiFailure(
            StatusCodes.Status409Conflict,
            "email_already_registered",
            "Ese correo ya está asociado a otra cuenta.",
            new Dictionary<string, string> { ["email"] = "Elige un correo distinto." });
    }
    catch (MySqlException)
    {
        return StorageUnavailable("No se pudo actualizar tu información. Intenta de nuevo más tarde.");
    }
    catch (InvalidOperationException)
    {
        return StorageUnavailable("No se pudo actualizar tu información. Intenta de nuevo más tarde.");
    }
});

api.MapPost("/logout", async (HttpContext httpContext, CancellationToken cancellationToken) =>
{
    try
    {
        if (httpContext.Request.Cookies.TryGetValue(sessionCookieName, out var rawToken) && TryHashSessionToken(rawToken, out var tokenHash))
        {
            await using var connection = await OpenConnectionAsync(connectionString, cancellationToken);
            await using var command = new MySqlCommand("DELETE FROM sesiones_usuario WHERE token_hash = @tokenHash", connection);
            command.Parameters.Add("@tokenHash", MySqlDbType.Binary, 32).Value = tokenHash;
            await command.ExecuteNonQueryAsync(cancellationToken);
        }

        DeleteSessionCookie(httpContext, sessionCookieName, secureSessionCookie);
        return Results.NoContent();
    }
    catch (MySqlException)
    {
        return StorageUnavailable("No se pudo cerrar la sesión. Intenta de nuevo más tarde.");
    }
});

api.MapPost("/password/forgot", async (
    ForgotPasswordRequest request,
    IPasswordResetEmailSender emailSender,
    ILogger<Program> logger,
    CancellationToken cancellationToken) =>
{
    var genericResponse = PasswordResetRequested();
    var emailErrors = new Dictionary<string, string>();
    ValidateEmail(request.Email, emailErrors);
    if (emailErrors.Count > 0)
    {
        return genericResponse;
    }

    string? userId = null;
    string? recipientName = null;
    string? normalizedEmail = null;
    string? tokenHash = null;
    string? resetToken = null;

    try
    {
        normalizedEmail = NormalizeEmail(request.Email!);
        await using var connection = await OpenConnectionAsync(connectionString, cancellationToken);
        await using (var findUser = new MySqlCommand(
            "SELECT id, nombre FROM usuarios WHERE correo = @email LIMIT 1",
            connection))
        {
            findUser.Parameters.AddWithValue("@email", normalizedEmail);
            await using var reader = await findUser.ExecuteReaderAsync(cancellationToken);
            if (!await reader.ReadAsync(cancellationToken))
            {
                return genericResponse;
            }

            userId = reader.GetString("id");
            recipientName = reader.IsDBNull(reader.GetOrdinal("nombre")) ? string.Empty : reader.GetString("nombre");
        }

        await using (var recentRequest = new MySqlCommand(
            "SELECT EXISTS (SELECT 1 FROM tokens_recuperacion_contrasena " +
            "WHERE usuario_id = @userId AND usado_en IS NULL AND expira_en > UTC_TIMESTAMP() " +
            "AND creado_en > DATE_SUB(UTC_TIMESTAMP(), INTERVAL 1 MINUTE))",
            connection))
        {
            recentRequest.Parameters.AddWithValue("@userId", userId);
            if (Convert.ToInt32(await recentRequest.ExecuteScalarAsync(cancellationToken)) == 1)
            {
                return genericResponse;
            }
        }

        var rawToken = RandomNumberGenerator.GetBytes(32);
        resetToken = ToBase64Url(rawToken);
        tokenHash = Convert.ToHexString(SHA256.HashData(rawToken));
        CryptographicOperations.ZeroMemory(rawToken);
        var expiresAt = DateTime.UtcNow.Add(resetTokenLifetime);

        await using (var transaction = await connection.BeginTransactionAsync(cancellationToken))
        {
            await using var purgeOldTokens = new MySqlCommand(
                "DELETE FROM tokens_recuperacion_contrasena " +
                "WHERE usuario_id = @userId AND (usado_en IS NOT NULL OR expira_en <= UTC_TIMESTAMP())",
                connection,
                transaction);
            purgeOldTokens.Parameters.AddWithValue("@userId", userId);
            await purgeOldTokens.ExecuteNonQueryAsync(cancellationToken);

            await using var invalidateOldTokens = new MySqlCommand(
                "UPDATE tokens_recuperacion_contrasena SET usado_en = UTC_TIMESTAMP() " +
                "WHERE usuario_id = @userId AND usado_en IS NULL",
                connection,
                transaction);
            invalidateOldTokens.Parameters.AddWithValue("@userId", userId);
            await invalidateOldTokens.ExecuteNonQueryAsync(cancellationToken);

            await using var insertToken = new MySqlCommand(
                "INSERT INTO tokens_recuperacion_contrasena (token_hash, usuario_id, expira_en) " +
                "VALUES (@tokenHash, @userId, @expiresAt)",
                connection,
                transaction);
            insertToken.Parameters.AddWithValue("@tokenHash", tokenHash);
            insertToken.Parameters.AddWithValue("@userId", userId);
            insertToken.Parameters.Add("@expiresAt", MySqlDbType.DateTime).Value = expiresAt;
            await insertToken.ExecuteNonQueryAsync(cancellationToken);
            await transaction.CommitAsync(cancellationToken);
        }

        await emailSender.SendAsync(
            new PasswordResetEmail(normalizedEmail, recipientName, resetToken),
            cancellationToken);
    }
    catch (MySqlException exception)
    {
        logger.LogError(
            exception,
            "MySQL error while processing a password reset request. Error number {ErrorNumber}, SQL state {SqlState}.",
            exception.Number,
            exception.SqlState);
    }
    catch (Exception exception) when (exception is not OperationCanceledException)
    {
        logger.LogWarning(
            "Password-reset request could not be completed. Error type: {ErrorType}.",
            exception.GetType().Name);

        if (tokenHash is not null && userId is not null)
        {
            await RevokePasswordResetTokenAsync(connectionString, userId, tokenHash, cancellationToken);
        }
    }

    return genericResponse;
});

api.MapPost("/password/reset", async (
    ResetPasswordRequest request,
    IPasswordHasher<Account> passwordHasher,
    HttpContext httpContext,
    ILogger<Program> logger,
    CancellationToken cancellationToken) =>
{
    var errors = new Dictionary<string, string>();
    ValidatePassword(request.NewPassword, errors, "newPassword");
    if (string.IsNullOrWhiteSpace(request.Token) || request.Token.Length != 43)
    {
        errors["token"] = "El enlace de restablecimiento no es válido.";
    }

    if (errors.Count > 0)
    {
        return ValidationFailure(errors);
    }

    if (!TryHashPasswordResetToken(request.Token!, out var tokenHash))
    {
        return InvalidOrExpiredResetToken();
    }

    try
    {
        await using var connection = await OpenConnectionAsync(connectionString, cancellationToken);
        await using var transaction = await connection.BeginTransactionAsync(cancellationToken);
        string? userId;
        await using (var findToken = new MySqlCommand(
            "SELECT usuario_id FROM tokens_recuperacion_contrasena " +
            "WHERE token_hash = @tokenHash AND usado_en IS NULL AND expira_en > UTC_TIMESTAMP() FOR UPDATE",
            connection,
            transaction))
        {
            findToken.Parameters.AddWithValue("@tokenHash", tokenHash);
            await using var reader = await findToken.ExecuteReaderAsync(cancellationToken);
            userId = await reader.ReadAsync(cancellationToken) ? reader.GetString("usuario_id") : null;
        }

        if (userId is null)
        {
            await transaction.RollbackAsync(cancellationToken);
            return InvalidOrExpiredResetToken();
        }

        var account = new Account(userId, string.Empty, string.Empty);
        var passwordHash = passwordHasher.HashPassword(account, request.NewPassword!);

        await using (var updatePassword = new MySqlCommand(
            "UPDATE usuarios SET hash_contrasena = @passwordHash WHERE id = @userId",
            connection,
            transaction))
        {
            updatePassword.Parameters.AddWithValue("@passwordHash", passwordHash);
            updatePassword.Parameters.AddWithValue("@userId", userId);
            await updatePassword.ExecuteNonQueryAsync(cancellationToken);
        }

        await using (var markTokensUsed = new MySqlCommand(
            "UPDATE tokens_recuperacion_contrasena SET usado_en = UTC_TIMESTAMP() " +
            "WHERE usuario_id = @userId AND usado_en IS NULL",
            connection,
            transaction))
        {
            markTokensUsed.Parameters.AddWithValue("@userId", userId);
            await markTokensUsed.ExecuteNonQueryAsync(cancellationToken);
        }

        await using (var revokeSessions = new MySqlCommand(
            "DELETE FROM sesiones_usuario WHERE usuario_id = @userId",
            connection,
            transaction))
        {
            revokeSessions.Parameters.AddWithValue("@userId", userId);
            await revokeSessions.ExecuteNonQueryAsync(cancellationToken);
        }

        await transaction.CommitAsync(cancellationToken);
        DeleteSessionCookie(httpContext, sessionCookieName, secureSessionCookie);
        return Results.Ok(new { message = "La contraseña se actualizó. Inicia sesión con tu nueva contraseña." });
    }
    catch (MySqlException exception)
    {
        logger.LogError(
            exception,
            "MySQL error while completing a password reset. Error number {ErrorNumber}, SQL state {SqlState}.",
            exception.Number,
            exception.SqlState);
        return StorageUnavailable("No se pudo actualizar la contraseña. Intenta de nuevo más tarde.");
    }
});

app.Run();

static Dictionary<string, string> ValidateRegistration(RegisterRequest request)
{
    var errors = new Dictionary<string, string>();
    ValidateEmail(request.Email, errors);

    if (string.IsNullOrWhiteSpace(request.Name) || request.Name.Trim().Length > 150)
    {
        errors["name"] = "Escribe tu nombre (máximo 150 caracteres).";
    }

    if (request.LegalConsent is not true)
    {
        errors["legalConsent"] = "Debes aceptar el Aviso de privacidad y los Términos.";
    }

    ValidatePassword(request.Password, errors);
    return errors;
}

static Dictionary<string, string> ValidateAccountProfileUpdate(AccountProfileUpdateRequest request)
{
    var errors = new Dictionary<string, string>();
    if (string.IsNullOrWhiteSpace(request.Name) || request.Name.Trim().Length > 150)
        errors["name"] = "Escribe tu nombre (máximo 150 caracteres).";
    ValidateEmail(request.Email, errors);
    return errors;
}

static Dictionary<string, string> ValidateLogin(LoginRequest request)
{
    var errors = new Dictionary<string, string>();
    ValidateEmail(request.Email, errors);
    if (string.IsNullOrEmpty(request.Password) || request.Password.Length > 128)
    {
        errors["password"] = "Escribe una contraseña válida.";
    }

    return errors;
}

static void ValidateEmail(string? email, IDictionary<string, string> errors)
{
    if (string.IsNullOrWhiteSpace(email) || email.Trim().Length > 254)
    {
        errors["email"] = "Escribe un correo electrónico válido.";
        return;
    }

    try
    {
        var parsed = new MailAddress(email.Trim());
        if (!string.Equals(parsed.Address, email.Trim(), StringComparison.OrdinalIgnoreCase) ||
            !parsed.Host.Contains('.') ||
            parsed.Host[0] == '.' ||
            parsed.Host[^1] == '.')
        {
            errors["email"] = "Escribe un correo electrónico válido.";
        }
    }
    catch (FormatException)
    {
        errors["email"] = "Escribe un correo electrónico válido.";
    }
}

static void ValidatePassword(string? password, IDictionary<string, string> errors, string fieldName = "password")
{
    if (string.IsNullOrWhiteSpace(password) || password.Length < 8 || password.Length > 128)
    {
        errors[fieldName] = "La contraseña debe tener entre 8 y 128 caracteres.";
    }
}

static Dictionary<string, string> ValidateCv(CvProfileRequest request)
{
    var errors = new Dictionary<string, string>();
    if (string.IsNullOrWhiteSpace(request.Title) || request.Title.Trim().Length > 160)
        errors["title"] = "Escribe un titular profesional de hasta 160 caracteres.";
    if (request.Summary?.Trim().Length > 2000)
        errors["summary"] = "El resumen no puede superar 2000 caracteres.";
    if (request.Phone?.Trim() is { Length: > 32 })
        errors["phone"] = "El teléfono no puede superar 32 caracteres.";
    else if (!string.IsNullOrWhiteSpace(request.Phone))
    {
        var phone = request.Phone.Trim();
        if (phone.Count(char.IsAsciiDigit) is < 10 or > 15 ||
            phone.Any(character => !char.IsAsciiDigit(character) && !"+() -.".Contains(character)))
            errors["phone"] = "Escribe un teléfono válido con entre 10 y 15 dígitos.";
    }

    if (request.Skills is null || request.Skills.Length > 30 || request.Skills.Any(skill => string.IsNullOrWhiteSpace(skill) || skill.Trim().Length > 60))
        errors["skills"] = "Agrega hasta 30 habilidades, con un máximo de 60 caracteres cada una.";
    if (request.Experience is null || request.Experience.Length > 10 || request.Experience.Any(item =>
            item is null || string.IsNullOrWhiteSpace(item.Position) || item.Position.Trim().Length > 120 ||
            string.IsNullOrWhiteSpace(item.Company) || item.Company.Trim().Length > 120 ||
            item.Location?.Length > 120 || item.Start?.Length > 50 || item.End?.Length > 50 || item.Description?.Length > 1500))
        errors["experience"] = "Revisa los datos de experiencia. Puedes agregar hasta 10 registros.";
    if (request.Education is null || request.Education.Length > 10 || request.Education.Any(item =>
            item is null || string.IsNullOrWhiteSpace(item.Institution) || item.Institution.Trim().Length > 150 ||
            string.IsNullOrWhiteSpace(item.Program) || item.Program.Trim().Length > 150 ||
            item.Start?.Length > 50 || item.End?.Length > 50 || item.Description?.Length > 1000))
        errors["education"] = "Revisa los datos de educación. Puedes agregar hasta 10 registros.";

    return errors;
}

static T ReadJson<T>(MySqlDataReader reader, string columnName)
{
    if (reader.IsDBNull(reader.GetOrdinal(columnName)))
        return System.Text.Json.JsonSerializer.Deserialize<T>("[]")!;
    return System.Text.Json.JsonSerializer.Deserialize<T>(reader.GetString(columnName)) ??
           System.Text.Json.JsonSerializer.Deserialize<T>("[]")!;
}

static string? Clean(string? value) => string.IsNullOrWhiteSpace(value) ? null : value.Trim();

static string? TrustedUserId(HttpContext context)
{
    var userId = context.Request.Headers["X-User-Id"].FirstOrDefault()?.Trim();
    return string.IsNullOrWhiteSpace(userId) || userId.Length > 36 ? null : userId;
}

static string NormalizeEmail(string email) => email.Trim().ToLowerInvariant();

static IResult ValidationFailure(Dictionary<string, string> errors) => ApiFailure(
    StatusCodes.Status400BadRequest,
    "validation_error",
    "Revisa los datos enviados.",
    errors);

static IResult InvalidCredentials() => ApiFailure(
    StatusCodes.Status401Unauthorized,
    "invalid_credentials",
    "El correo o la contraseña no son correctos.");

static IResult InvalidSession() => ApiFailure(
    StatusCodes.Status401Unauthorized,
    "unauthenticated",
    "Inicia sesión para continuar.");

static IResult PasswordResetRequested() => Results.Ok(new
{
    message = "Si el correo está asociado a una cuenta, recibirás instrucciones para restablecer tu contraseña.",
});

static IResult InvalidOrExpiredResetToken() => ApiFailure(
    StatusCodes.Status400BadRequest,
    "invalid_or_expired_reset_token",
    "El enlace no es válido o ya venció. Solicita uno nuevo.");

static IResult StorageUnavailable(string message) => ApiFailure(
    StatusCodes.Status503ServiceUnavailable,
    "identity_storage_unavailable",
    message);

static IResult ApiFailure(
    int statusCode,
    string code,
    string message,
    Dictionary<string, string>? fieldErrors = null) =>
    Results.Json(new ApiError(code, message, fieldErrors ?? new Dictionary<string, string>()), statusCode: statusCode);

static PublicAccount ToPublicAccount(Account account) => new(account.Id, account.Name, account.Email, account.Role);

static async Task SeedModeratorAccountAsync(string? connectionString, string? configuredEmail, string? password, IServiceProvider services)
{
    if (string.IsNullOrWhiteSpace(configuredEmail) || string.IsNullOrWhiteSpace(password)) return;
    var email = NormalizeEmail(configuredEmail);
    if (password.Length is < 8 or > 128 || !MailAddress.TryCreate(email, out _))
        throw new InvalidOperationException("Moderator seed credentials have invalid format.");

    using var scope = services.CreateScope();
    var passwordHasher = scope.ServiceProvider.GetRequiredService<IPasswordHasher<Account>>();
    await using var connection = await OpenConnectionAsync(connectionString, CancellationToken.None);
    string? userId = null;
    string? existingHash = null;
    string? existingName = null;
    await using (var find = new MySqlCommand("SELECT id, nombre, hash_contrasena FROM usuarios WHERE correo=@email LIMIT 1", connection))
    {
        find.Parameters.AddWithValue("@email", email);
        await using var reader = await find.ExecuteReaderAsync();
        if (await reader.ReadAsync())
        {
            userId = reader.GetString("id");
            existingName = reader.IsDBNull(reader.GetOrdinal("nombre")) ? "Moderador de prueba" : reader.GetString("nombre");
            existingHash = reader.IsDBNull(reader.GetOrdinal("hash_contrasena")) ? null : reader.GetString("hash_contrasena");
        }
    }

    var account = new Account(userId ?? Guid.NewGuid().ToString(), email, existingName ?? "Moderador de prueba") { Role = "moderator" };
    var generatedHash = existingHash ?? passwordHasher.HashPassword(account, password);
    await using var command = userId is null
        ? new MySqlCommand("INSERT INTO usuarios (id, correo, nombre, hash_contrasena, rol) VALUES (@id,@email,@name,@hash,'moderator')", connection)
        : new MySqlCommand("UPDATE usuarios SET rol='moderator', hash_contrasena=COALESCE(hash_contrasena,@hash) WHERE id=@id", connection);
    command.Parameters.AddWithValue("@id", account.Id);
    command.Parameters.AddWithValue("@email", email);
    command.Parameters.AddWithValue("@name", account.Name);
    command.Parameters.AddWithValue("@hash", generatedHash);
    await command.ExecuteNonQueryAsync();
}

static string ToBase64Url(byte[] value) =>
    Convert.ToBase64String(value).TrimEnd('=').Replace('+', '-').Replace('/', '_');

static bool TryHashPasswordResetToken(string rawToken, out string tokenHash)
{
    tokenHash = string.Empty;
    try
    {
        var tokenBytes = Convert.FromBase64String(rawToken.Replace('-', '+').Replace('_', '/') + "=");
        if (tokenBytes.Length != 32)
        {
            CryptographicOperations.ZeroMemory(tokenBytes);
            return false;
        }

        tokenHash = Convert.ToHexString(SHA256.HashData(tokenBytes));
        CryptographicOperations.ZeroMemory(tokenBytes);
        return true;
    }
    catch (FormatException)
    {
        return false;
    }
}

static async Task RevokePasswordResetTokenAsync(
    string? connectionString,
    string userId,
    string tokenHash,
    CancellationToken cancellationToken)
{
    try
    {
        await using var connection = await OpenConnectionAsync(connectionString, cancellationToken);
        await using var command = new MySqlCommand(
            "UPDATE tokens_recuperacion_contrasena SET usado_en = UTC_TIMESTAMP() " +
            "WHERE token_hash = @tokenHash AND usuario_id = @userId AND usado_en IS NULL",
            connection);
        command.Parameters.AddWithValue("@tokenHash", tokenHash);
        command.Parameters.AddWithValue("@userId", userId);
        await command.ExecuteNonQueryAsync(cancellationToken);
    }
    catch (MySqlException)
    {
        // The generic response is preserved if SMTP or cleanup is unavailable.
    }
}

static async Task<MySqlConnection> OpenConnectionAsync(string? connectionString, CancellationToken cancellationToken)
{
    if (string.IsNullOrWhiteSpace(connectionString))
    {
        throw new InvalidOperationException("ConnectionStrings:Default is not configured.");
    }

    var connection = new MySqlConnection(connectionString);
    await connection.OpenAsync(cancellationToken);
    return connection;
}

static async Task<string> CreateSessionAsync(
    MySqlConnection connection,
    string accountId,
    TimeSpan sessionLifetime,
    MySqlTransaction? transaction,
    CancellationToken cancellationToken)
{
    var rawToken = RandomNumberGenerator.GetBytes(32);
    var tokenHash = SHA256.HashData(rawToken);
    var encodedToken = Convert.ToBase64String(rawToken).TrimEnd('=').Replace('+', '-').Replace('/', '_');
    var expiresAt = DateTime.UtcNow.Add(sessionLifetime);

    await using var command = new MySqlCommand(
        "INSERT INTO sesiones_usuario (token_hash, usuario_id, expira_en) VALUES (@tokenHash, @userId, @expiresAt)",
        connection,
        transaction);
    command.Parameters.Add("@tokenHash", MySqlDbType.Binary, 32).Value = tokenHash;
    command.Parameters.AddWithValue("@userId", accountId);
    command.Parameters.Add("@expiresAt", MySqlDbType.DateTime).Value = expiresAt;
    await command.ExecuteNonQueryAsync(cancellationToken);
    return encodedToken;
}

static void AppendSessionCookie(HttpContext httpContext, string cookieName, string sessionToken, TimeSpan sessionLifetime, bool secure)
{
    httpContext.Response.Cookies.Delete(cookieName, new CookieOptions
    {
        HttpOnly = true,
        Secure = secure,
        SameSite = SameSiteMode.Lax,
        Path = "/",
    });
    httpContext.Response.Cookies.Append(cookieName, sessionToken, new CookieOptions
    {
        HttpOnly = true,
        Secure = secure,
        SameSite = SameSiteMode.Lax,
        Path = "/",
        IsEssential = true,
        MaxAge = sessionLifetime,
        Expires = DateTimeOffset.UtcNow.Add(sessionLifetime),
    });
}

static void DeleteSessionCookie(HttpContext httpContext, string cookieName, bool secure)
{
    httpContext.Response.Cookies.Delete(cookieName, new CookieOptions
    {
        HttpOnly = true,
        Secure = secure,
        SameSite = SameSiteMode.Lax,
        Path = "/",
    });
}

static bool TryHashSessionToken(string rawToken, out byte[] tokenHash)
{
    tokenHash = [];
    if (rawToken.Length != 43)
    {
        return false;
    }

    try
    {
        var base64 = rawToken.Replace('-', '+').Replace('_', '/') + "=";
        var token = Convert.FromBase64String(base64);
        if (token.Length != 32)
        {
            return false;
        }

        tokenHash = SHA256.HashData(token);
        CryptographicOperations.ZeroMemory(token);
        return true;
    }
    catch (FormatException)
    {
        return false;
    }
}

sealed class Account(string id, string email, string name)
{
    public string Id { get; } = id;
    public string Email { get; } = email;
    public string Name { get; } = name;
    public string Role { get; set; } = "user";
    public string? PasswordHash { get; set; }
}

sealed record RegisterRequest(string? Name, string? Email, string? Password, bool? LegalConsent);
sealed record AccountProfileUpdateRequest(string? Name, string? Email);
sealed record LoginRequest(string? Email, string? Password);
sealed record ForgotPasswordRequest(string? Email);
sealed record ResetPasswordRequest(string? Token, string? NewPassword);
sealed record PublicAccount(string Id, string Name, string Email, string Role = "user");
sealed record InternalContact(string Email);
sealed record CvProfileRequest(
    string? Title,
    string? Summary,
    string? Location,
    string? Phone,
    string[]? Skills,
    CvExperienceRequest[]? Experience,
    CvEducationRequest[]? Education);
sealed record CvExperienceRequest(string? Position, string? Company, string? Location, string? Start, string? End, bool Current, string? Description);
sealed record CvEducationRequest(string? Institution, string? Program, string? Start, string? End, string? Description);
sealed record CvProfileDto(string FullName, string Email, string Title, string Summary, string? Location, string? Phone, string[] Skills, CvExperience[] Experience, CvEducation[] Education, string UpdatedAt);
sealed record CvExperience(string Position, string Company, string? Location, string Start, string? End, bool Current, string? Description);
sealed record CvEducation(string Institution, string Program, string Start, string? End, string? Description);
sealed record ApiError(string Code, string Message, Dictionary<string, string> FieldErrors);
