using System.Data;
using System.Net.Http.Json;
using System.Text.Json;
using Jobly.Jobs.Api.Services;
using MySqlConnector;

var builder = WebApplication.CreateBuilder(args);
var connectionString = builder.Configuration.GetConnectionString("Default");
var companiesBaseUrl = builder.Configuration["Services:CompaniesBaseUrl"] ?? "http://localhost:5102";
var identityBaseUrl = builder.Configuration["Services:IdentityBaseUrl"] ?? "http://localhost:5101";
builder.Services.AddHttpClient("Companies", client =>
{
    client.BaseAddress = new Uri($"{companiesBaseUrl.TrimEnd('/')}/", UriKind.Absolute);
    client.Timeout = TimeSpan.FromSeconds(5);
});
builder.Services.AddHttpClient<IdentitySessionClient>(client =>
{
    client.BaseAddress = new Uri($"{identityBaseUrl.TrimEnd('/')}/", UriKind.Absolute);
    client.Timeout = TimeSpan.FromSeconds(5);
});

var app = builder.Build();

app.MapGet("/health", () => Results.Ok(new { service = "Jobs", status = "ok" }));

var api = app.MapGroup("/api/jobs");
api.MapGet("/ping", () => Results.Ok(new { service = "Jobs", message = "pong" }));

api.MapGet("/saved", async (
    int? page,
    int? pageSize,
    HttpContext httpContext,
    IdentitySessionClient identity,
    IHttpClientFactory httpClientFactory,
    CancellationToken cancellationToken) =>
{
    var session = await FindCurrentUserAsync(httpContext, identity, cancellationToken);
    if (session.Unavailable) return IdentityUnavailable();
    if (session.Account is null) return Unauthenticated();
    var currentUser = session.Account;

    var pagination = Pagination.Create(page, pageSize);
    try
    {
        var rows = new List<JobRow>();
        int total;
        await using (var connection = await OpenConnection(connectionString, cancellationToken))
        {
            await using (var countCommand = new MySqlCommand(
                "SELECT COUNT(*) FROM vacantes_guardadas WHERE usuario_id = @userId", connection))
            {
                countCommand.Parameters.AddWithValue("@userId", currentUser.Id);
                total = Convert.ToInt32(await countCommand.ExecuteScalarAsync(cancellationToken));
            }

            await using var command = new MySqlCommand("""
                SELECT v.id, v.empresa_id, v.titulo, v.ubicacion, v.modalidad, v.sueldo_min, v.sueldo_max,
                       v.fuente_sueldo, v.candidatura_rapida, v.url_postulacion_externa,
                       v.habilidades, v.buscamos, v.funciones, v.publicada_en, v.estado
                FROM vacantes_guardadas vg
                INNER JOIN vacantes v ON v.id = vg.vacante_id
                WHERE vg.usuario_id = @userId
                ORDER BY vg.guardada_en DESC, v.id ASC
                LIMIT @pageSize OFFSET @offset
                """, connection);
            command.Parameters.AddWithValue("@userId", currentUser.Id);
            command.Parameters.Add("@pageSize", MySqlDbType.Int32).Value = pagination.PageSize;
            command.Parameters.Add("@offset", MySqlDbType.Int32).Value = pagination.Offset;
            await using var reader = await command.ExecuteReaderAsync(cancellationToken);
            while (await reader.ReadAsync(cancellationToken)) rows.Add(ReadJobRow(reader));
        }

        var items = await AddCompanySummariesAsync(rows, httpClientFactory, cancellationToken);
        return Results.Ok(new PaginatedResult<JobDto>(items, pagination.Page, pagination.PageSize, total));
    }
    catch (MySqlException)
    {
        return DatabaseUnavailable();
    }
    catch (InvalidOperationException)
    {
        return DatabaseUnavailable();
    }
    catch (HttpRequestException)
    {
        return CompanyServiceUnavailable();
    }
    catch (TaskCanceledException) when (!cancellationToken.IsCancellationRequested)
    {
        return CompanyServiceUnavailable();
    }
    catch (JsonException)
    {
        return CompanyServiceUnavailable();
    }
});

api.MapPut("/{id}/saved", async (
    string id,
    HttpContext httpContext,
    IdentitySessionClient identity,
    CancellationToken cancellationToken) =>
{
    var session = await FindCurrentUserAsync(httpContext, identity, cancellationToken);
    if (session.Unavailable) return IdentityUnavailable();
    if (session.Account is null) return Unauthenticated();
    var currentUser = session.Account;

    try
    {
        await using var connection = await OpenConnection(connectionString, cancellationToken);
        await using var command = new MySqlCommand("""
            INSERT IGNORE INTO vacantes_guardadas (usuario_id, vacante_id)
            SELECT @userId, v.id FROM vacantes v WHERE v.id = @jobId
            """, connection);
        command.Parameters.AddWithValue("@userId", currentUser.Id);
        command.Parameters.AddWithValue("@jobId", id);
        await command.ExecuteNonQueryAsync(cancellationToken);

        await using var exists = new MySqlCommand(
            "SELECT EXISTS (SELECT 1 FROM vacantes WHERE id = @jobId)", connection);
        exists.Parameters.AddWithValue("@jobId", id);
        if (Convert.ToInt32(await exists.ExecuteScalarAsync(cancellationToken)) == 0)
            return NotFound("No se encontro la vacante solicitada.");

        return Results.NoContent();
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

api.MapDelete("/{id}/saved", async (
    string id,
    HttpContext httpContext,
    IdentitySessionClient identity,
    CancellationToken cancellationToken) =>
{
    var session = await FindCurrentUserAsync(httpContext, identity, cancellationToken);
    if (session.Unavailable) return IdentityUnavailable();
    if (session.Account is null) return Unauthenticated();
    var currentUser = session.Account;

    try
    {
        await using var connection = await OpenConnection(connectionString, cancellationToken);
        await using var command = new MySqlCommand(
            "DELETE FROM vacantes_guardadas WHERE usuario_id = @userId AND vacante_id = @jobId", connection);
        command.Parameters.AddWithValue("@userId", currentUser.Id);
        command.Parameters.AddWithValue("@jobId", id);
        await command.ExecuteNonQueryAsync(cancellationToken);
        return Results.NoContent();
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

api.MapGet("/applications", async (
    int? page,
    int? pageSize,
    HttpContext httpContext,
    IdentitySessionClient identity,
    IHttpClientFactory httpClientFactory,
    CancellationToken cancellationToken) =>
{
    var session = await FindCurrentUserAsync(httpContext, identity, cancellationToken);
    if (session.Unavailable) return IdentityUnavailable();
    if (session.Account is null) return Unauthenticated();

    var pagination = Pagination.Create(page, pageSize);
    try
    {
        var applications = new List<ApplicationRow>();
        int total;
        await using (var connection = await OpenConnection(connectionString, cancellationToken))
        {
            await using (var countCommand = new MySqlCommand(
                "SELECT COUNT(*) FROM postulaciones WHERE usuario_id = @userId", connection))
            {
                countCommand.Parameters.AddWithValue("@userId", session.Account.Id);
                total = Convert.ToInt32(await countCommand.ExecuteScalarAsync(cancellationToken));
            }

            await using var command = new MySqlCommand("""
                SELECT p.id AS application_id, p.estado AS application_status, p.postulada_en,
                       v.id, v.empresa_id, v.titulo, v.ubicacion, v.modalidad, v.sueldo_min, v.sueldo_max,
                       v.fuente_sueldo, v.candidatura_rapida, v.url_postulacion_externa,
                       v.habilidades, v.buscamos, v.funciones, v.publicada_en, v.estado
                FROM postulaciones p
                INNER JOIN vacantes v ON v.id = p.vacante_id
                WHERE p.usuario_id = @userId
                ORDER BY p.postulada_en DESC, p.id DESC
                LIMIT @pageSize OFFSET @offset
                """, connection);
            command.Parameters.AddWithValue("@userId", session.Account.Id);
            command.Parameters.Add("@pageSize", MySqlDbType.Int32).Value = pagination.PageSize;
            command.Parameters.Add("@offset", MySqlDbType.Int32).Value = pagination.Offset;
            await using var reader = await command.ExecuteReaderAsync(cancellationToken);
            while (await reader.ReadAsync(cancellationToken))
            {
                var appliedAt = DateTime.SpecifyKind(reader.GetDateTime("postulada_en"), DateTimeKind.Utc);
                applications.Add(new ApplicationRow(
                    reader.GetString("application_id"),
                    ToApplicationStatus(reader.GetString("application_status")),
                    appliedAt.ToString("O"),
                    ReadJobRow(reader)));
            }
        }

        var jobs = await AddCompanySummariesAsync(
            applications.Select(application => application.Job).ToArray(),
            httpClientFactory,
            cancellationToken);
        var items = applications.Select((application, index) => new JobApplicationDto(
            application.Id,
            application.Job.Id,
            application.Status,
            application.CreatedAt,
            jobs[index])).ToArray();
        return Results.Ok(new PaginatedResult<JobApplicationDto>(items, pagination.Page, pagination.PageSize, total));
    }
    catch (MySqlException)
    {
        return DatabaseUnavailable();
    }
    catch (InvalidOperationException)
    {
        return DatabaseUnavailable();
    }
    catch (HttpRequestException)
    {
        return CompanyServiceUnavailable();
    }
    catch (TaskCanceledException) when (!cancellationToken.IsCancellationRequested)
    {
        return CompanyServiceUnavailable();
    }
    catch (JsonException)
    {
        return CompanyServiceUnavailable();
    }
});

api.MapPost("/{id}/apply", async (
    string id,
    ApplicationRequest request,
    HttpContext httpContext,
    IdentitySessionClient identity,
    IHttpClientFactory httpClientFactory,
    CancellationToken cancellationToken) =>
{
    var session = await FindCurrentUserAsync(httpContext, identity, cancellationToken);
    if (session.Unavailable) return IdentityUnavailable();
    if (session.Account is null) return Unauthenticated();

    var errors = ValidateApplicationRequest(request);
    if (errors.Count > 0) return ValidationFailure(errors);

    JobRow? job;
    try
    {
        await using var connection = await OpenConnection(connectionString, cancellationToken);
        await using var command = new MySqlCommand("""
            SELECT id, empresa_id, titulo, ubicacion, modalidad, sueldo_min, sueldo_max,
                   fuente_sueldo, candidatura_rapida, url_postulacion_externa,
                   habilidades, buscamos, funciones, publicada_en, estado
            FROM vacantes WHERE id = @jobId LIMIT 1
            """, connection);
        command.Parameters.AddWithValue("@jobId", id);
        await using var reader = await command.ExecuteReaderAsync(CommandBehavior.SingleRow, cancellationToken);
        job = await reader.ReadAsync(cancellationToken) ? ReadJobRow(reader) : null;
    }
    catch (MySqlException)
    {
        return DatabaseUnavailable();
    }
    catch (InvalidOperationException)
    {
        return DatabaseUnavailable();
    }

    if (job is null) return NotFound("No se encontro la vacante solicitada.");
    if (job.Status != "open") return ApplicationConflict("job_closed", "Esta vacante ya no acepta postulaciones.");
    if (!string.IsNullOrWhiteSpace(job.ExternalUrl))
        return ApplicationConflict("external_application", "Esta vacante recibe postulaciones en el sitio de la empresa.");

    if (!httpContext.Request.Cookies.TryGetValue("jobly.session", out var sessionToken))
        return Unauthenticated();
    IdentityCv? savedCv;
    try
    {
        savedCv = await identity.GetCvAsync(sessionToken, cancellationToken);
    }
    catch (HttpRequestException)
    {
        return IdentityUnavailable();
    }
    catch (TaskCanceledException) when (!cancellationToken.IsCancellationRequested)
    {
        return IdentityUnavailable();
    }
    catch (JsonException)
    {
        return IdentityUnavailable();
    }
    if (savedCv is null)
        return ApplicationConflict("cv_required", "Crea y guarda tu CV en tu perfil antes de postularte.");

    JobDto jobDto;
    try
    {
        jobDto = (await AddCompanySummariesAsync([job], httpClientFactory, cancellationToken))[0];
    }
    catch (HttpRequestException)
    {
        return CompanyServiceUnavailable();
    }
    catch (TaskCanceledException) when (!cancellationToken.IsCancellationRequested)
    {
        return CompanyServiceUnavailable();
    }
    catch (JsonException)
    {
        return CompanyServiceUnavailable();
    }

    var applicationId = Guid.NewGuid().ToString();
    var phone = Clean(request.Phone);
    var coverLetter = Clean(request.CoverLetter);
    var cvSnapshot = JsonSerializer.Serialize(savedCv with { Phone = phone }, JsonSerializerOptions.Web);
    try
    {
        await using var connection = await OpenConnection(connectionString, cancellationToken);
        await using var transaction = await connection.BeginTransactionAsync(cancellationToken);
        string? currentStatus = null;
        string? externalUrl = null;
        await using (var lockJob = new MySqlCommand(
            "SELECT estado, url_postulacion_externa FROM vacantes WHERE id = @jobId FOR UPDATE",
            connection,
            transaction))
        {
            lockJob.Parameters.AddWithValue("@jobId", id);
            await using var reader = await lockJob.ExecuteReaderAsync(CommandBehavior.SingleRow, cancellationToken);
            if (await reader.ReadAsync(cancellationToken))
            {
                currentStatus = reader.GetString("estado");
                externalUrl = NullableString(reader, "url_postulacion_externa");
            }
        }

        if (currentStatus is null)
        {
            await transaction.RollbackAsync(cancellationToken);
            return NotFound("No se encontro la vacante solicitada.");
        }
        if (currentStatus != "abierta")
        {
            await transaction.RollbackAsync(cancellationToken);
            return ApplicationConflict("job_closed", "Esta vacante ya no acepta postulaciones.");
        }
        if (!string.IsNullOrWhiteSpace(externalUrl))
        {
            await transaction.RollbackAsync(cancellationToken);
            return ApplicationConflict("external_application", "Esta vacante recibe postulaciones en el sitio de la empresa.");
        }

        await using var insert = new MySqlCommand("""
            INSERT INTO postulaciones
                (id, usuario_id, vacante_id, correo_contacto, telefono_contacto, carta_presentacion, cv_snapshot)
            VALUES (@id, @userId, @jobId, @email, @phone, @coverLetter, @cvSnapshot)
            """, connection, transaction);
        insert.Parameters.AddWithValue("@id", applicationId);
        insert.Parameters.AddWithValue("@userId", session.Account.Id);
        insert.Parameters.AddWithValue("@jobId", id);
        insert.Parameters.AddWithValue("@email", session.Account.Email);
        insert.Parameters.AddWithValue("@phone", (object?)phone ?? DBNull.Value);
        insert.Parameters.AddWithValue("@coverLetter", (object?)coverLetter ?? DBNull.Value);
        insert.Parameters.AddWithValue("@cvSnapshot", cvSnapshot);
        await insert.ExecuteNonQueryAsync(cancellationToken);
        await transaction.CommitAsync(cancellationToken);

        var createdAt = DateTime.UtcNow.ToString("O");
        var result = new JobApplicationDto(applicationId, id, "sent", createdAt, jobDto);
        return Results.Created("/api/jobs/applications", result);
    }
    catch (MySqlException exception) when (exception.Number == 1062)
    {
        return ApplicationConflict("application_already_exists", "Ya te postulaste a esta vacante.");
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

api.MapGet("/", async (
    string? q,
    string? l,
    string? modality,
    string? companyId,
    string? status,
    int? page,
    int? pageSize,
    IHttpClientFactory httpClientFactory,
    CancellationToken cancellationToken) =>
{
    var pagination = Pagination.Create(page, pageSize);
    var search = Clean(q);
    var location = Clean(l);
    var normalizedModality = Clean(modality)?.ToLowerInvariant();
    if (normalizedModality is not (null or "presencial" or "hibrido" or "remoto"))
    {
        return Results.Json(
            new ApiError("validation_error", "La modalidad debe ser presencial, hibrido o remoto.", new Dictionary<string, string> { ["modality"] = "Valor no permitido." }),
            statusCode: StatusCodes.Status400BadRequest);
    }
    var normalizedCompanyId = Clean(companyId);
    var databaseStatus = status?.Trim().ToLowerInvariant() switch
    {
        null or "" => null,
        "open" => "abierta",
        "closed" => "cerrada",
        _ => "invalid",
    };
    if (databaseStatus == "invalid")
    {
        return Results.Json(
            new ApiError("validation_error", "El estado debe ser open o closed.", new Dictionary<string, string> { ["status"] = "Valor no permitido." }),
            statusCode: StatusCodes.Status400BadRequest);
    }
    try
    {
        var matchingCompanyIds = await FindCompanyIdsAsync(search, httpClientFactory, cancellationToken);
        var companyParameters = matchingCompanyIds.Select((_, index) => $"@companyMatch{index}").ToArray();
        var companyMatchClause = companyParameters.Length == 0
            ? string.Empty
            : $" OR v.empresa_id IN ({string.Join(", ", companyParameters)})";
        var filters = "WHERE (@q IS NULL OR v.titulo LIKE CONCAT('%', @q, '%') " +
                      "OR JSON_SEARCH(v.habilidades, 'one', CONCAT('%', @q, '%')) IS NOT NULL " +
                      "OR JSON_SEARCH(v.buscamos, 'one', CONCAT('%', @q, '%')) IS NOT NULL " +
                      "OR JSON_SEARCH(v.funciones, 'one', CONCAT('%', @q, '%')) IS NOT NULL" +
                      companyMatchClause + ") " +
                      "AND (@location IS NULL OR v.ubicacion LIKE CONCAT('%', @location, '%')) " +
                      "AND (@modality IS NULL OR v.modalidad = @modality) " +
                      "AND (@companyId IS NULL OR v.empresa_id = @companyId) " +
                      "AND (@status IS NULL OR v.estado = @status)";
        var total = 0;
        var rows = new List<JobRow>();
        await using (var connection = await OpenConnection(connectionString, cancellationToken))
        {
            await using var countCommand = new MySqlCommand($"SELECT COUNT(*) FROM vacantes v {filters}", connection);
            AddFilters(countCommand, search, location, normalizedModality, normalizedCompanyId, databaseStatus, matchingCompanyIds, companyParameters);
            total = Convert.ToInt32(await countCommand.ExecuteScalarAsync(cancellationToken));

            await using var command = new MySqlCommand($"""
                SELECT v.id, v.empresa_id, v.titulo, v.ubicacion, v.modalidad, v.sueldo_min, v.sueldo_max,
                       v.fuente_sueldo, v.candidatura_rapida, v.url_postulacion_externa,
                       v.habilidades, v.buscamos, v.funciones, v.publicada_en, v.estado
                FROM vacantes v
                {filters}
                ORDER BY v.publicada_en DESC, v.id ASC
                LIMIT @pageSize OFFSET @offset
                """, connection);
            AddFilters(command, search, location, normalizedModality, normalizedCompanyId, databaseStatus, matchingCompanyIds, companyParameters);
            command.Parameters.Add("@pageSize", MySqlDbType.Int32).Value = pagination.PageSize;
            command.Parameters.Add("@offset", MySqlDbType.Int32).Value = pagination.Offset;

            await using var reader = await command.ExecuteReaderAsync(cancellationToken);
            while (await reader.ReadAsync(cancellationToken)) rows.Add(ReadJobRow(reader));
        }

        var items = await AddCompanySummariesAsync(rows, httpClientFactory, cancellationToken);
        return Results.Ok(new PaginatedResult<JobDto>(items, pagination.Page, pagination.PageSize, total));
    }
    catch (MySqlException)
    {
        return DatabaseUnavailable();
    }
    catch (InvalidOperationException)
    {
        return DatabaseUnavailable();
    }
    catch (HttpRequestException)
    {
        return CompanyServiceUnavailable();
    }
    catch (TaskCanceledException) when (!cancellationToken.IsCancellationRequested)
    {
        return CompanyServiceUnavailable();
    }
    catch (JsonException)
    {
        return CompanyServiceUnavailable();
    }
});

api.MapGet("/{id}", async (
    string id,
    IHttpClientFactory httpClientFactory,
    CancellationToken cancellationToken) =>
{
    try
    {
        JobRow? row;
        await using (var connection = await OpenConnection(connectionString, cancellationToken))
        {
            await using var command = new MySqlCommand("""
                SELECT v.id, v.empresa_id, v.titulo, v.ubicacion, v.modalidad, v.sueldo_min, v.sueldo_max,
                       v.fuente_sueldo, v.candidatura_rapida, v.url_postulacion_externa,
                       v.habilidades, v.buscamos, v.funciones, v.publicada_en, v.estado
                FROM vacantes v
                WHERE v.id = @id
                LIMIT 1
                """, connection);
            command.Parameters.Add("@id", MySqlDbType.VarChar).Value = id;

            await using var reader = await command.ExecuteReaderAsync(CommandBehavior.SingleRow, cancellationToken);
            row = await reader.ReadAsync(cancellationToken) ? ReadJobRow(reader) : null;
        }

        if (row is null) return NotFound("No se encontró la vacante solicitada.");
        var items = await AddCompanySummariesAsync([row], httpClientFactory, cancellationToken);
        return Results.Ok(items[0]);
    }
    catch (MySqlException)
    {
        return DatabaseUnavailable();
    }
    catch (InvalidOperationException)
    {
        return DatabaseUnavailable();
    }
    catch (HttpRequestException)
    {
        return CompanyServiceUnavailable();
    }
    catch (TaskCanceledException) when (!cancellationToken.IsCancellationRequested)
    {
        return CompanyServiceUnavailable();
    }
    catch (JsonException)
    {
        return CompanyServiceUnavailable();
    }
});

app.Run();

static async Task<SessionLookup> FindCurrentUserAsync(
    HttpContext httpContext,
    IdentitySessionClient identity,
    CancellationToken cancellationToken)
{
    if (!httpContext.Request.Cookies.TryGetValue("jobly.session", out var sessionToken))
        return new SessionLookup(null, false);

    try
    {
        return new SessionLookup(await identity.GetAccountAsync(sessionToken, cancellationToken), false);
    }
    catch (HttpRequestException)
    {
        return new SessionLookup(null, true);
    }
    catch (JsonException)
    {
        return new SessionLookup(null, true);
    }
    catch (TaskCanceledException) when (!cancellationToken.IsCancellationRequested)
    {
        return new SessionLookup(null, true);
    }
}

static IResult Unauthenticated() => Results.Json(
    new ApiError("unauthenticated", "Inicia sesion para guardar vacantes."),
    statusCode: StatusCodes.Status401Unauthorized);

static IResult IdentityUnavailable() => Results.Json(
    new ApiError("identity_unavailable", "No se pudo validar la sesiÃ³n en este momento."),
    statusCode: StatusCodes.Status503ServiceUnavailable);

static IResult ValidationFailure(Dictionary<string, string> errors) => Results.Json(
    new ApiError("validation_error", "Revisa los datos de la postulacion.", errors),
    statusCode: StatusCodes.Status400BadRequest);

static Dictionary<string, string> ValidateApplicationRequest(ApplicationRequest request)
{
    var errors = new Dictionary<string, string>();
    var phone = request.Phone?.Trim();
    var digitCount = phone?.Count(char.IsAsciiDigit) ?? 0;
    var phoneCharactersAreValid = phone is null || phone.All(character =>
        char.IsAsciiDigit(character) || "+() -.".Contains(character));
    if (!string.IsNullOrWhiteSpace(phone) && (phone.Length > 25 || digitCount is < 10 or > 15 || !phoneCharactersAreValid))
        errors["phone"] = "Escribe un teléfono válido con entre 10 y 15 dígitos.";

    if (request.CoverLetter?.Length > 3000)
        errors["coverLetter"] = "La carta de presentacion no puede superar 3000 caracteres.";

    return errors;
}

static string ToApplicationStatus(string databaseStatus) => databaseStatus switch
{
    "enviada" => "sent",
    "en_revision" => "in_review",
    "preseleccionada" => "shortlisted",
    "entrevista" => "interview",
    "oferta" => "offer",
    "contratada" => "hired",
    "rechazada" => "rejected",
    "cancelada" => "cancelled",
    _ => "sent",
};

static IResult ApplicationConflict(string code, string message) => Results.Json(
    new ApiError(code, message),
    statusCode: StatusCodes.Status409Conflict);

static async Task<MySqlConnection> OpenConnection(string? connectionString, CancellationToken cancellationToken)
{
    if (string.IsNullOrWhiteSpace(connectionString))
        throw new InvalidOperationException("ConnectionStrings:Default is not configured.");

    var connection = new MySqlConnection(connectionString);
    await connection.OpenAsync(cancellationToken);
    return connection;
}

static void AddFilters(
    MySqlCommand command,
    string? search,
    string? location,
    string? modality,
    string? companyId,
    string? status,
    IReadOnlyList<string> companyMatchIds,
    IReadOnlyList<string> companyParameters)
{
    command.Parameters.Add("@q", MySqlDbType.VarChar).Value = (object?)search ?? DBNull.Value;
    command.Parameters.Add("@location", MySqlDbType.VarChar).Value = (object?)location ?? DBNull.Value;
    command.Parameters.Add("@modality", MySqlDbType.VarChar).Value = (object?)modality ?? DBNull.Value;
    command.Parameters.Add("@companyId", MySqlDbType.VarChar).Value = (object?)companyId ?? DBNull.Value;
    command.Parameters.Add("@status", MySqlDbType.VarChar).Value = (object?)status ?? DBNull.Value;
    for (var index = 0; index < companyMatchIds.Count; index++)
        command.Parameters.Add(companyParameters[index], MySqlDbType.VarChar).Value = companyMatchIds[index];
}

static async Task<string[]> FindCompanyIdsAsync(
    string? search,
    IHttpClientFactory httpClientFactory,
    CancellationToken cancellationToken)
{
    if (search is null) return [];

    var client = httpClientFactory.CreateClient("Companies");
    var encodedSearch = Uri.EscapeDataString(search);
    return await client.GetFromJsonAsync<string[]>(
        $"internal/companies/search-ids?q={encodedSearch}", cancellationToken) ?? [];
}

static async Task<IReadOnlyList<JobDto>> AddCompanySummariesAsync(
    IReadOnlyList<JobRow> rows,
    IHttpClientFactory httpClientFactory,
    CancellationToken cancellationToken)
{
    if (rows.Count == 0) return [];

    var companyIds = rows.Select(row => row.CompanyId).Distinct(StringComparer.Ordinal).ToArray();
    var queryIds = Uri.EscapeDataString(string.Join(',', companyIds));
    var client = httpClientFactory.CreateClient("Companies");
    var companies = await client.GetFromJsonAsync<CompanySummaryDto[]>(
        $"internal/companies/summaries?ids={queryIds}", cancellationToken) ?? [];
    var companiesById = companies.ToDictionary(company => company.Id, StringComparer.Ordinal);

    return rows.Select(row =>
    {
        if (!companiesById.TryGetValue(row.CompanyId, out var company))
            throw new HttpRequestException("The Companies service did not return a required company summary.");
        return row.ToDto(company);
    }).ToArray();
}

static string? Clean(string? value) => string.IsNullOrWhiteSpace(value) ? null : value.Trim();

static IResult DatabaseUnavailable() => Results.Json(
    new ApiError("database_unavailable", "No se pudo consultar las vacantes en este momento."),
    statusCode: StatusCodes.Status503ServiceUnavailable);

static IResult CompanyServiceUnavailable() => Results.Json(
    new ApiError("company_service_unavailable", "No se pudo consultar la información de las empresas."),
    statusCode: StatusCodes.Status503ServiceUnavailable);

static IResult NotFound(string message) => Results.Json(
    new ApiError("not_found", message),
    statusCode: StatusCodes.Status404NotFound);

static JobRow ReadJobRow(MySqlDataReader reader)
{
    var publishedAt = DateTime.SpecifyKind(reader.GetDateTime("publicada_en"), DateTimeKind.Utc);
    var salarySource = reader.GetString("fuente_sueldo") switch
    {
        "estimacion" => "estimate",
        _ => "employer",
    };

    return new JobRow(
        reader.GetString("id"),
        reader.GetString("empresa_id"),
        reader.GetString("titulo"),
        reader.GetString("ubicacion"),
        reader.GetString("modalidad"),
        NullableInt32(reader, "sueldo_min"),
        NullableInt32(reader, "sueldo_max"),
        salarySource,
        reader.GetBoolean("candidatura_rapida"),
        NullableString(reader, "url_postulacion_externa"),
        ReadJsonArray(reader, "habilidades"),
        ReadJsonArray(reader, "buscamos"),
        ReadJsonArray(reader, "funciones"),
        publishedAt.ToString("O"),
        reader.GetString("estado") == "cerrada" ? "closed" : "open");
}

static int? NullableInt32(MySqlDataReader reader, string name)
{
    var ordinal = reader.GetOrdinal(name);
    return reader.IsDBNull(ordinal) ? null : Convert.ToInt32(reader.GetValue(ordinal));
}

static string? NullableString(MySqlDataReader reader, string name) =>
    reader.IsDBNull(reader.GetOrdinal(name)) ? null : reader.GetString(name);

static string[] ReadJsonArray(MySqlDataReader reader, string name)
{
    if (reader.IsDBNull(reader.GetOrdinal(name))) return [];
    return JsonSerializer.Deserialize<string[]>(reader.GetString(name)) ?? [];
}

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
internal sealed record ApiError(string Code, string Message, IReadOnlyDictionary<string, string>? FieldErrors = null);
internal sealed record SessionLookup(IdentityAccount? Account, bool Unavailable);
internal sealed record ApplicationRequest(string? Phone, string? CoverLetter);
internal sealed record ApplicationRow(string Id, string Status, string CreatedAt, JobRow Job);
internal sealed record JobApplicationDto(string Id, string JobId, string Status, string CreatedAt, JobDto Job);
internal sealed record JobRow(
    string Id,
    string CompanyId,
    string Title,
    string Location,
    string Modality,
    int? SalaryMin,
    int? SalaryMax,
    string SalarySource,
    bool QuickApply,
    string? ExternalUrl,
    string[] Skills,
    string[] LookingFor,
    string[] Responsibilities,
    string PostedAt,
    string Status)
{
    public JobDto ToDto(CompanySummaryDto company) => new(
        Id,
        Title,
        Location,
        company,
        Modality,
        SalaryMin,
        SalaryMax,
        SalarySource,
        QuickApply,
        ExternalUrl,
        Skills,
        LookingFor,
        Responsibilities,
        PostedAt,
        Status);
}
internal sealed record JobDto(
    string Id,
    string Title,
    string Location,
    CompanySummaryDto Company,
    string Modality,
    int? SalaryMin,
    int? SalaryMax,
    string SalarySource,
    bool QuickApply,
    string? ExternalUrl,
    string[] Skills,
    string[] LookingFor,
    string[] Responsibilities,
    string PostedAt,
    string Status);
internal sealed record CompanySummaryDto(
    string Id,
    string Slug,
    string Name,
    string? LogoUrl,
    decimal Rating,
    string Industry,
    string Hq,
    string Size);
