using System.Data;
using System.Globalization;
using System.Text;
using MySqlConnector;

var builder = WebApplication.CreateBuilder(args);
var connectionString = builder.Configuration.GetConnectionString("Default");
var identityBaseUrl = builder.Configuration["Services:IdentityBaseUrl"] ?? "http://localhost:5101";
builder.Services.AddHttpClient("IdentityRoles", client =>
{
    client.BaseAddress = new Uri($"{identityBaseUrl.TrimEnd('/')}/", UriKind.Absolute);
    client.Timeout = TimeSpan.FromSeconds(5);
});

var app = builder.Build();
const string CompanyColumns = "e.id, e.slug, e.nombre, e.url_logo, e.sector, e.sede, e.tamano, e.anio_fundacion, e.tipo_empresa, e.sitio_web, e.descripcion, e.calificacion, e.pct_recomienda, e.pct_aprueba_director, e.cal_cultura, e.cal_diversidad, e.cal_conciliacion, e.cal_direccion, e.cal_sueldo, e.cal_carrera, e.total_resenas, e.total_vacantes, e.total_sueldos, e.total_entrevistas";

app.MapGet("/health", () => Results.Ok(new { service = "Companies", status = "ok" }));

var api = app.MapGroup("/api/companies");
api.MapGet("/ping", () => Results.Ok(new { service = "Companies", message = "pong" }));

api.MapGet("/me", async (HttpContext context, CancellationToken cancellationToken) =>
{
    var userId = TrustedUserId(context);
    if (userId is null) return Unauthenticated();
    try
    {
        await using var connection = await OpenConnection(connectionString, cancellationToken);
        await using var command = new MySqlCommand("SELECT " + CompanyColumns + " FROM empresas e WHERE e.reclutador_usuario_id = @userId LIMIT 1", connection);
        command.Parameters.AddWithValue("@userId", userId);
        await using var reader = await command.ExecuteReaderAsync(CommandBehavior.SingleRow, cancellationToken);
        return await reader.ReadAsync(cancellationToken) ? Results.Ok(ReadCompany(reader)) : NotFoundWithCode("Tu cuenta aún no administra una empresa.", "company_not_found");
    }
    catch (MySqlException) { return DatabaseUnavailable(); }
    catch (InvalidOperationException) { return DatabaseUnavailable(); }
});

api.MapPost("/", async (CompanyRequest request, HttpContext context, CancellationToken cancellationToken) =>
{
    var userId = TrustedUserId(context);
    if (userId is null) return Unauthenticated();
    var errors = ValidateCompany(request);
    if (errors.Count > 0) return ValidationFailure(errors);
    try
    {
        await using var connection = await OpenConnection(connectionString, cancellationToken);
        await using (var existing = new MySqlCommand("SELECT id FROM empresas WHERE reclutador_usuario_id = @userId LIMIT 1", connection))
        {
            existing.Parameters.AddWithValue("@userId", userId);
            if (await existing.ExecuteScalarAsync(cancellationToken) is not null) return CompanyConflict();
        }

        var slugBase = Slugify(request.Name!);
        var slug = slugBase;
        for (var suffix = 2; ; suffix++)
        {
            await using var slugCheck = new MySqlCommand("SELECT EXISTS(SELECT 1 FROM empresas WHERE slug=@slug)", connection);
            slugCheck.Parameters.AddWithValue("@slug", slug);
            if (Convert.ToInt32(await slugCheck.ExecuteScalarAsync(cancellationToken)) == 0) break;
            var suffixText = $"-{suffix}";
            slug = slugBase[..Math.Min(slugBase.Length, 120 - suffixText.Length)] + suffixText;
        }

        var id = Guid.NewGuid().ToString();
        await using var insert = new MySqlCommand("""
            INSERT INTO empresas (id, slug, nombre, sector, sede, tamano, sitio_web, descripcion, reclutador_usuario_id)
            VALUES (@id, @slug, @name, @industry, @hq, @size, @website, @description, @userId)
            """, connection);
        insert.Parameters.AddWithValue("@id", id);
        insert.Parameters.AddWithValue("@slug", slug);
        insert.Parameters.AddWithValue("@name", request.Name!.Trim());
        insert.Parameters.AddWithValue("@industry", request.Industry!.Trim());
        insert.Parameters.AddWithValue("@hq", request.Hq!.Trim());
        insert.Parameters.AddWithValue("@size", request.Size!.Trim());
        insert.Parameters.AddWithValue("@website", (object?)Clean(request.Website) ?? DBNull.Value);
        insert.Parameters.AddWithValue("@description", (object?)Clean(request.Description) ?? DBNull.Value);
        insert.Parameters.AddWithValue("@userId", userId);
        await insert.ExecuteNonQueryAsync(cancellationToken);
        return Results.Created($"/api/companies/{slug}", new CompanyDto(id, slug, request.Name!.Trim(), null, request.Industry.Trim(), request.Hq.Trim(), request.Size.Trim(), null, null, Clean(request.Website), Clean(request.Description), 0m, 0, 0, EmptySubratings(), new CompanyCountsDto(0, 0, 0, 0)));
    }
    catch (MySqlException exception) when (exception.Number == 1062) { return CompanyConflict(); }
    catch (MySqlException) { return DatabaseUnavailable(); }
    catch (InvalidOperationException) { return DatabaseUnavailable(); }
});

api.MapPut("/me", async (CompanyRequest request, HttpContext context, CancellationToken cancellationToken) =>
{
    var userId = TrustedUserId(context);
    if (userId is null) return Unauthenticated();
    var errors = ValidateCompany(request);
    if (errors.Count > 0) return ValidationFailure(errors);
    try
    {
        await using var connection = await OpenConnection(connectionString, cancellationToken);
        await using var update = new MySqlCommand("""
            UPDATE empresas SET nombre=@name, sector=@industry, sede=@hq, tamano=@size,
                sitio_web=@website, descripcion=@description
            WHERE reclutador_usuario_id=@userId
            """, connection);
        update.Parameters.AddWithValue("@name", request.Name!.Trim());
        update.Parameters.AddWithValue("@industry", request.Industry!.Trim());
        update.Parameters.AddWithValue("@hq", request.Hq!.Trim());
        update.Parameters.AddWithValue("@size", request.Size!.Trim());
        update.Parameters.AddWithValue("@website", (object?)Clean(request.Website) ?? DBNull.Value);
        update.Parameters.AddWithValue("@description", (object?)Clean(request.Description) ?? DBNull.Value);
        update.Parameters.AddWithValue("@userId", userId);
        await update.ExecuteNonQueryAsync(cancellationToken);
        await using var select = new MySqlCommand("SELECT " + CompanyColumns + " FROM empresas e WHERE e.reclutador_usuario_id=@userId LIMIT 1", connection);
        select.Parameters.AddWithValue("@userId", userId);
        await using var reader = await select.ExecuteReaderAsync(CommandBehavior.SingleRow, cancellationToken);
        return await reader.ReadAsync(cancellationToken) ? Results.Ok(ReadCompany(reader)) : NotFoundWithCode("Tu cuenta aún no administra una empresa.", "company_not_found");
    }
    catch (MySqlException) { return DatabaseUnavailable(); }
    catch (InvalidOperationException) { return DatabaseUnavailable(); }
});

api.MapGet("/by-recruiter/{userId}", async (string userId, HttpContext context, CancellationToken cancellationToken) =>
{
    if (!string.Equals(TrustedUserId(context), userId, StringComparison.Ordinal)) return Unauthenticated();
    try
    {
        await using var connection = await OpenConnection(connectionString, cancellationToken);
        await using var command = new MySqlCommand("SELECT e.id, e.slug, e.nombre, e.url_logo, e.calificacion, e.sector, e.sede, e.tamano FROM empresas e WHERE e.reclutador_usuario_id=@userId LIMIT 1", connection);
        command.Parameters.AddWithValue("@userId", userId);
        await using var reader = await command.ExecuteReaderAsync(CommandBehavior.SingleRow, cancellationToken);
        if (!await reader.ReadAsync(cancellationToken)) return NotFoundWithCode("No hay una empresa vinculada a esta cuenta.", "company_not_found");
        return Results.Ok(new CompanySummaryDto(reader.GetString("id"), reader.GetString("slug"), reader.GetString("nombre"), NullableString(reader, "url_logo"), reader.GetDecimal("calificacion"), reader.GetString("sector"), reader.GetString("sede"), reader.GetString("tamano")));
    }
    catch (MySqlException) { return DatabaseUnavailable(); }
    catch (InvalidOperationException) { return DatabaseUnavailable(); }
});

app.MapPatch("/internal/companies/{id}/metrics", async (
    string id, CompanyMetricsRequest request, HttpContext context, IHttpClientFactory clients, CancellationToken cancellationToken) =>
{
    var userId = TrustedUserId(context);
    if (userId is null) return Unauthenticated();
    if (request.Rating is < 0 or > 5 || request.RecommendPct is < 0 or > 100 || request.CeoApprovalPct is < 0 or > 100 || request.ReviewCount < 0)
        return ValidationFailure(new Dictionary<string, string> { ["metrics"] = "Los indicadores de la empresa están fuera de rango." });
    try
    {
        var identity = clients.CreateClient("IdentityRoles");
        using var roleRequest = new HttpRequestMessage(HttpMethod.Get, "api/identity/role");
        roleRequest.Headers.TryAddWithoutValidation("X-User-Id", userId);
        using var roleResponse = await identity.SendAsync(roleRequest, cancellationToken);
        roleResponse.EnsureSuccessStatusCode();
        var role = await roleResponse.Content.ReadFromJsonAsync<RoleResponse>(cancellationToken: cancellationToken);
        if (role?.Role is not ("moderator" or "admin")) return Forbidden();

        await using var connection = await OpenConnection(connectionString, cancellationToken);
        await using var update = new MySqlCommand("""
            UPDATE empresas SET calificacion=@rating, pct_recomienda=@recommendPct,
                pct_aprueba_director=@ceoPct, total_resenas=@reviewCount
            WHERE id=@id
            """, connection);
        update.Parameters.AddWithValue("@rating", request.Rating);
        update.Parameters.AddWithValue("@recommendPct", request.RecommendPct);
        update.Parameters.AddWithValue("@ceoPct", request.CeoApprovalPct);
        update.Parameters.AddWithValue("@reviewCount", request.ReviewCount);
        update.Parameters.AddWithValue("@id", id);
        return await update.ExecuteNonQueryAsync(cancellationToken) > 0 ? Results.NoContent() : NotFound("No encontramos esa empresa.");
    }
    catch (HttpRequestException) { return DatabaseUnavailable(); }
    catch (TaskCanceledException) when (!cancellationToken.IsCancellationRequested) { return DatabaseUnavailable(); }
    catch (System.Text.Json.JsonException) { return DatabaseUnavailable(); }
    catch (MySqlException) { return DatabaseUnavailable(); }
    catch (InvalidOperationException) { return DatabaseUnavailable(); }
});

api.MapGet("/", async (string? q, string? l, int? page, int? pageSize, CancellationToken cancellationToken) =>
{
    var pagination = Pagination.Create(page, pageSize);
    var query = Clean(q);
    var location = Clean(l);

    try
    {
        await using var connection = await OpenConnection(connectionString, cancellationToken);
        var filters = "WHERE (@q IS NULL OR e.nombre LIKE CONCAT('%', @q, '%') OR e.sector LIKE CONCAT('%', @q, '%')) " +
                      "AND (@location IS NULL OR e.sede LIKE CONCAT('%', @location, '%'))";

        await using var countCommand = new MySqlCommand($"SELECT COUNT(*) FROM empresas e {filters}", connection);
        AddText(countCommand, "@q", query);
        AddText(countCommand, "@location", location);
        var total = Convert.ToInt32(await countCommand.ExecuteScalarAsync(cancellationToken));

        await using var command = new MySqlCommand($"""
            SELECT {CompanyColumns}
            FROM empresas e
            {filters}
            ORDER BY e.total_vacantes DESC, e.calificacion DESC, e.nombre ASC
            LIMIT @pageSize OFFSET @offset
            """, connection);
        AddText(command, "@q", query);
        AddText(command, "@location", location);
        command.Parameters.Add("@pageSize", MySqlDbType.Int32).Value = pagination.PageSize;
        command.Parameters.Add("@offset", MySqlDbType.Int32).Value = pagination.Offset;

        var items = new List<CompanyDto>();
        await using var reader = await command.ExecuteReaderAsync(cancellationToken);
        while (await reader.ReadAsync(cancellationToken)) items.Add(ReadCompany(reader));

        return Results.Ok(new PaginatedResult<CompanyDto>(items, pagination.Page, pagination.PageSize, total));
    }
    catch (MySqlException)
    {
        return DatabaseUnavailable();
    }
    catch (InvalidOperationException)
    {
        return DatabaseUnavailable();
    }
});

api.MapGet("/{slug}", async (string slug, CancellationToken cancellationToken) =>
{
    try
    {
        await using var connection = await OpenConnection(connectionString, cancellationToken);
        await using var command = new MySqlCommand($"""
            SELECT {CompanyColumns}
            FROM empresas e
            WHERE e.slug = @slug
            LIMIT 1
            """, connection);
        AddText(command, "@slug", slug);

        await using var reader = await command.ExecuteReaderAsync(CommandBehavior.SingleRow, cancellationToken);
        if (!await reader.ReadAsync(cancellationToken)) return NotFound("No se encontró la empresa solicitada.");
        return Results.Ok(ReadCompany(reader));
    }
    catch (MySqlException)
    {
        return DatabaseUnavailable();
    }
    catch (InvalidOperationException)
    {
        return DatabaseUnavailable();
    }
});

app.MapGet("/internal/companies/summaries", async (string? ids, CancellationToken cancellationToken) =>
{
    var companyIds = (ids ?? string.Empty)
        .Split(',', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries)
        .Distinct(StringComparer.Ordinal)
        .ToArray();
    if (companyIds.Length is 0 or > 100)
    {
        return Results.Json(
            new ApiError("validation_error", "Envía entre 1 y 100 IDs de empresa."),
            statusCode: StatusCodes.Status400BadRequest);
    }

    try
    {
        await using var connection = await OpenConnection(connectionString, cancellationToken);
        var parameterNames = companyIds.Select((_, index) => $"@id{index}").ToArray();
        await using var command = new MySqlCommand($"""
            SELECT e.id, e.slug, e.nombre, e.url_logo, e.calificacion,
                   e.sector, e.sede, e.tamano
            FROM empresas e
            WHERE e.id IN ({string.Join(", ", parameterNames)})
            """, connection);
        for (var index = 0; index < companyIds.Length; index++)
            AddText(command, parameterNames[index], companyIds[index]);

        var items = new List<CompanySummaryDto>();
        await using var reader = await command.ExecuteReaderAsync(cancellationToken);
        while (await reader.ReadAsync(cancellationToken))
        {
            items.Add(new CompanySummaryDto(
                reader.GetString("id"),
                reader.GetString("slug"),
                reader.GetString("nombre"),
                NullableString(reader, "url_logo"),
                reader.GetDecimal("calificacion"),
                reader.GetString("sector"),
                reader.GetString("sede"),
                reader.GetString("tamano")));
        }

        return Results.Ok(items);
    }
    catch (MySqlException)
    {
        return DatabaseUnavailable();
    }
    catch (InvalidOperationException)
    {
        return DatabaseUnavailable();
    }
});

app.MapGet("/internal/companies/search-ids", async (string? q, CancellationToken cancellationToken) =>
{
    var query = Clean(q);
    if (query is null) return Results.Ok(Array.Empty<string>());

    try
    {
        await using var connection = await OpenConnection(connectionString, cancellationToken);
        await using var command = new MySqlCommand("""
            SELECT e.id
            FROM empresas e
            WHERE e.nombre LIKE CONCAT('%', @q, '%') OR e.sector LIKE CONCAT('%', @q, '%')
            ORDER BY e.total_vacantes DESC, e.calificacion DESC, e.nombre ASC
            LIMIT 500
            """, connection);
        AddText(command, "@q", query);

        var ids = new List<string>();
        await using var reader = await command.ExecuteReaderAsync(cancellationToken);
        while (await reader.ReadAsync(cancellationToken)) ids.Add(reader.GetString("id"));
        return Results.Ok(ids);
    }
    catch (MySqlException)
    {
        return DatabaseUnavailable();
    }
    catch (InvalidOperationException)
    {
        return DatabaseUnavailable();
    }
});

app.Run();

static async Task<MySqlConnection> OpenConnection(string? connectionString, CancellationToken cancellationToken)
{
    if (string.IsNullOrWhiteSpace(connectionString))
        throw new InvalidOperationException("ConnectionStrings:Default is not configured.");

    var connection = new MySqlConnection(connectionString);
    await connection.OpenAsync(cancellationToken);
    return connection;
}

static void AddText(MySqlCommand command, string name, string? value)
{
    command.Parameters.Add(name, MySqlDbType.VarChar).Value = (object?)value ?? DBNull.Value;
}

static string? Clean(string? value) => string.IsNullOrWhiteSpace(value) ? null : value.Trim();

static string? TrustedUserId(HttpContext context)
{
    var userId = context.Request.Headers["X-User-Id"].FirstOrDefault()?.Trim();
    return string.IsNullOrWhiteSpace(userId) || userId.Length > 36 ? null : userId;
}

static Dictionary<string, string> ValidateCompany(CompanyRequest request)
{
    var errors = new Dictionary<string, string>();
    ValidateRequired(request.Name, 150, "name", "Escribe el nombre de la empresa (máximo 150 caracteres).", errors);
    ValidateRequired(request.Industry, 100, "industry", "Escribe el sector (máximo 100 caracteres).", errors);
    ValidateRequired(request.Hq, 150, "hq", "Escribe la ciudad o sede (máximo 150 caracteres).", errors);
    ValidateRequired(request.Size, 80, "size", "Selecciona el tamaño de la empresa (máximo 80 caracteres).", errors);
    if (request.Description?.Length > 5000) errors["description"] = "La descripción no puede superar 5000 caracteres.";
    if (request.Website?.Length > 255) errors["website"] = "El sitio web no puede superar 255 caracteres.";
    else if (!string.IsNullOrWhiteSpace(request.Website) &&
             (!Uri.TryCreate(request.Website.Trim(), UriKind.Absolute, out var website) ||
              website.Scheme is not ("http" or "https") || string.IsNullOrWhiteSpace(website.Host)))
        errors["website"] = "Escribe una URL completa que comience con http:// o https://.";
    return errors;
}

static void ValidateRequired(string? value, int maxLength, string field, string message, IDictionary<string, string> errors)
{
    if (string.IsNullOrWhiteSpace(value) || value.Trim().Length > maxLength) errors[field] = message;
}

static string Slugify(string value)
{
    var normalized = value.Trim().Normalize(NormalizationForm.FormD);
    var builder = new StringBuilder();
    var separator = false;
    foreach (var character in normalized)
    {
        if (CharUnicodeInfo.GetUnicodeCategory(character) == UnicodeCategory.NonSpacingMark) continue;
        if (char.IsAsciiLetterOrDigit(character)) { builder.Append(char.ToLowerInvariant(character)); separator = false; }
        else if (builder.Length > 0 && !separator) { builder.Append('-'); separator = true; }
    }
    var result = builder.ToString().Trim('-');
    return string.IsNullOrWhiteSpace(result) ? $"empresa-{Guid.NewGuid():N}"[..16] : result[..Math.Min(result.Length, 120)];
}

static CompanySubratingsDto EmptySubratings() => new(0, 0, 0, 0, 0, 0);

static IResult DatabaseUnavailable() => Results.Json(
    new ApiError("database_unavailable", "No se pudo consultar el catálogo en este momento."),
    statusCode: StatusCodes.Status503ServiceUnavailable);

static IResult NotFound(string message) => Results.Json(
    new ApiError("not_found", message, new Dictionary<string, string>()),
    statusCode: StatusCodes.Status404NotFound);

static IResult NotFoundWithCode(string message, string code) => Results.Json(
    new ApiError(code, message, new Dictionary<string, string>()), statusCode: StatusCodes.Status404NotFound);

static IResult Unauthenticated() => Results.Json(
    new ApiError("unauthenticated", "Inicia sesión para continuar.", new Dictionary<string, string>()), statusCode: StatusCodes.Status401Unauthorized);

static IResult Forbidden() => Results.Json(
    new ApiError("forbidden", "Tu cuenta no tiene permisos para actualizar las métricas."), statusCode: StatusCodes.Status403Forbidden);

static IResult CompanyConflict() => Results.Json(
    new ApiError("company_already_exists", "Tu cuenta ya administra una empresa.", new Dictionary<string, string>()), statusCode: StatusCodes.Status409Conflict);

static IResult ValidationFailure(Dictionary<string, string> errors) => Results.Json(
    new ApiError("validation_error", "Revisa los datos de la empresa.", errors), statusCode: StatusCodes.Status400BadRequest);

static CompanyDto ReadCompany(MySqlDataReader reader) => new(
    reader.GetString("id"),
    reader.GetString("slug"),
    reader.GetString("nombre"),
    NullableString(reader, "url_logo"),
    reader.GetString("sector"),
    reader.GetString("sede"),
    reader.GetString("tamano"),
    reader.IsDBNull(reader.GetOrdinal("anio_fundacion")) ? null : reader.GetInt16("anio_fundacion"),
    NullableString(reader, "tipo_empresa"),
    NullableString(reader, "sitio_web"),
    NullableString(reader, "descripcion"),
    reader.GetDecimal("calificacion"),
    reader.GetByte("pct_recomienda"),
    reader.GetByte("pct_aprueba_director"),
    new CompanySubratingsDto(
        reader.GetDecimal("cal_cultura"),
        reader.GetDecimal("cal_diversidad"),
        reader.GetDecimal("cal_conciliacion"),
        reader.GetDecimal("cal_direccion"),
        reader.GetDecimal("cal_sueldo"),
        reader.GetDecimal("cal_carrera")),
    new CompanyCountsDto(
        reader.GetInt32("total_resenas"),
        reader.GetInt32("total_vacantes"),
        reader.GetInt32("total_sueldos"),
        reader.GetInt32("total_entrevistas")));

static string? NullableString(MySqlDataReader reader, string name) =>
    reader.IsDBNull(reader.GetOrdinal(name)) ? null : reader.GetString(name);

internal sealed record Pagination(int Page, int PageSize, int Offset)
{
    public static Pagination Create(int? page, int? pageSize)
    {
        var safePage = Math.Clamp(page ?? 1, 1, 1_000_000);
        var safePageSize = Math.Clamp(pageSize ?? 20, 1, 100);
        return new Pagination(safePage, safePageSize, (safePage - 1) * safePageSize);
    }
}

internal sealed record PaginatedResult<T>(IReadOnlyList<T> Items, int Page, int PageSize, int Total);
internal sealed record ApiError
{
    public string Code { get; }
    public string Message { get; }
    public IReadOnlyDictionary<string, string> FieldErrors { get; }

    public ApiError(string code, string message, IReadOnlyDictionary<string, string>? fieldErrors = null)
    {
        Code = code;
        Message = message;
        FieldErrors = fieldErrors ?? new Dictionary<string, string>();
    }
}
internal sealed record CompanyRequest(string? Name, string? Industry, string? Hq, string? Size, string? Website, string? Description);
internal sealed record CompanyMetricsRequest(decimal Rating, int RecommendPct, int CeoApprovalPct, int ReviewCount);
internal sealed record RoleResponse(string Role);
internal sealed record CompanyDto(
    string Id,
    string Slug,
    string Name,
    string? LogoUrl,
    string Industry,
    string Hq,
    string Size,
    int? Founded,
    string? Type,
    string? Website,
    string? Description,
    decimal Rating,
    int RecommendPct,
    int CeoApprovalPct,
    CompanySubratingsDto Subratings,
    CompanyCountsDto Counts);
internal sealed record CompanySubratingsDto(
    decimal Cultura,
    decimal Diversidad,
    decimal Conciliacion,
    decimal Direccion,
    decimal Sueldo,
    decimal Carrera);
internal sealed record CompanyCountsDto(int Reviews, int Jobs, int Salaries, int Interviews);
internal sealed record CompanySummaryDto(
    string Id,
    string Slug,
    string Name,
    string? LogoUrl,
    decimal Rating,
    string Industry,
    string Hq,
    string Size);
