using System.Data;
using System.Net.Http.Json;
using System.Text.Json;
using Jobly.Reviews.Api.Services;
using MySqlConnector;

var builder = WebApplication.CreateBuilder(args);
var connectionString = builder.Configuration.GetConnectionString("Default");
var companiesBaseUrl = builder.Configuration["Services:CompaniesBaseUrl"] ?? "http://localhost:5102";
var identityBaseUrl = builder.Configuration["Services:IdentityBaseUrl"] ?? "http://localhost:5101";
builder.Services.AddHttpClient<IdentitySessionClient>(client =>
{
    client.BaseAddress = new Uri($"{identityBaseUrl.TrimEnd('/')}/", UriKind.Absolute);
    client.Timeout = TimeSpan.FromSeconds(5);
});
builder.Services.AddHttpClient<CompanyDirectoryClient>(client =>
{
    client.BaseAddress = new Uri($"{companiesBaseUrl.TrimEnd('/')}/", UriKind.Absolute);
    client.Timeout = TimeSpan.FromSeconds(5);
});

var app = builder.Build();

app.MapGet("/health", () => Results.Ok(new { service = "Reviews", status = "ok" }));

var api = app.MapGroup("/api/reviews");
api.MapGet("/ping", () => Results.Ok(new { service = "Reviews", message = "pong" }));

api.MapGet("/", async (
    string? companyId,
    int? page,
    int? pageSize,
    CompanyDirectoryClient companies,
    CancellationToken cancellationToken) =>
{
    var normalizedCompanyId = Clean(companyId);
    if (normalizedCompanyId is null)
        return ValidationFailure(new Dictionary<string, string> { ["companyId"] = "Indica la empresa que quieres consultar." });

    try
    {
        var company = (await companies.GetSummariesAsync([normalizedCompanyId], cancellationToken)).SingleOrDefault();
        if (company is null) return NotFound("No encontramos esa empresa.");

        var pagination = Pagination.Create(page, pageSize);
        var rows = new List<ReviewRow>();
        int total;
        await using (var connection = await OpenConnection(connectionString, cancellationToken))
        {
            await using (var countCommand = new MySqlCommand(
                "SELECT COUNT(*) FROM resenas WHERE empresa_id = @companyId AND estado_moderacion = 'aprobada'", connection))
            {
                countCommand.Parameters.AddWithValue("@companyId", normalizedCompanyId);
                total = Convert.ToInt32(await countCommand.ExecuteScalarAsync(cancellationToken));
            }

            await using var command = new MySqlCommand("""
                SELECT id, empresa_id, calificacion, titulo, pros, contras, puesto, ubicacion,
                       situacion_laboral, recomienda, aprueba_director, perspectiva, votos_util,
                       fecha_publicacion, estado_moderacion
                FROM resenas
                WHERE empresa_id = @companyId AND estado_moderacion = 'aprobada'
                ORDER BY fecha_publicacion DESC, id DESC
                LIMIT @pageSize OFFSET @offset
                """, connection);
            command.Parameters.AddWithValue("@companyId", normalizedCompanyId);
            command.Parameters.Add("@pageSize", MySqlDbType.Int32).Value = pagination.PageSize;
            command.Parameters.Add("@offset", MySqlDbType.Int32).Value = pagination.Offset;
            await using var reader = await command.ExecuteReaderAsync(cancellationToken);
            while (await reader.ReadAsync(cancellationToken)) rows.Add(ReadReview(reader));
        }

        var items = rows.Select(row => ToReviewDto(row, company)).ToArray();
        return Results.Ok(new PaginatedResult<ReviewDto>(items, pagination.Page, pagination.PageSize, total));
    }
    catch (HttpRequestException)
    {
        return CompanyUnavailable();
    }
    catch (TaskCanceledException) when (!cancellationToken.IsCancellationRequested)
    {
        return CompanyUnavailable();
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

api.MapGet("/mine", async (
    int? page,
    int? pageSize,
    HttpContext httpContext,
    IdentitySessionClient identity,
    CompanyDirectoryClient companies,
    CancellationToken cancellationToken) =>
{
    var session = await FindCurrentUserAsync(httpContext, identity, cancellationToken);
    if (session.Unavailable) return IdentityUnavailable();
    if (session.Account is null) return Unauthenticated();

    var pagination = Pagination.Create(page, pageSize);
    try
    {
        var rows = new List<ReviewRow>();
        int total;
        await using (var connection = await OpenConnection(connectionString, cancellationToken))
        {
            await using (var countCommand = new MySqlCommand(
                "SELECT COUNT(*) FROM resenas WHERE autor_id = @userId", connection))
            {
                countCommand.Parameters.AddWithValue("@userId", session.Account.Id);
                total = Convert.ToInt32(await countCommand.ExecuteScalarAsync(cancellationToken));
            }

            await using var command = new MySqlCommand("""
                SELECT id, empresa_id, calificacion, titulo, pros, contras, puesto, ubicacion,
                       situacion_laboral, recomienda, aprueba_director, perspectiva, votos_util,
                       fecha_publicacion, estado_moderacion
                FROM resenas
                WHERE autor_id = @userId
                ORDER BY fecha_publicacion DESC, id DESC
                LIMIT @pageSize OFFSET @offset
                """, connection);
            command.Parameters.AddWithValue("@userId", session.Account.Id);
            command.Parameters.Add("@pageSize", MySqlDbType.Int32).Value = pagination.PageSize;
            command.Parameters.Add("@offset", MySqlDbType.Int32).Value = pagination.Offset;
            await using var reader = await command.ExecuteReaderAsync(cancellationToken);
            while (await reader.ReadAsync(cancellationToken)) rows.Add(ReadReview(reader));
        }

        var summaries = await companies.GetSummariesAsync(rows.Select(row => row.CompanyId), cancellationToken);
        var summariesById = summaries.ToDictionary(company => company.Id, StringComparer.Ordinal);
        var items = rows.Select(row => ToReviewDto(row, summariesById.GetValueOrDefault(row.CompanyId))).ToArray();
        return Results.Ok(new PaginatedResult<ReviewDto>(items, pagination.Page, pagination.PageSize, total));
    }
    catch (HttpRequestException)
    {
        return CompanyUnavailable();
    }
    catch (TaskCanceledException) when (!cancellationToken.IsCancellationRequested)
    {
        return CompanyUnavailable();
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

api.MapPost("/", async (
    CreateReviewRequest request,
    HttpContext httpContext,
    IdentitySessionClient identity,
    CompanyDirectoryClient companies,
    CancellationToken cancellationToken) =>
{
    var session = await FindCurrentUserAsync(httpContext, identity, cancellationToken);
    if (session.Unavailable) return IdentityUnavailable();
    if (session.Account is null) return Unauthenticated();

    var errors = ValidateReview(request);
    if (errors.Count > 0) return ValidationFailure(errors);

    var companyId = request.CompanyId!.Trim();
    CompanySummary? company;
    try
    {
        company = (await companies.GetSummariesAsync([companyId], cancellationToken)).SingleOrDefault();
    }
    catch (HttpRequestException)
    {
        return CompanyUnavailable();
    }
    catch (TaskCanceledException) when (!cancellationToken.IsCancellationRequested)
    {
        return CompanyUnavailable();
    }
    if (company is null) return NotFound("No encontramos esa empresa.");

    var id = Guid.NewGuid().ToString();
    try
    {
        await using var connection = await OpenConnection(connectionString, cancellationToken);
        await using var command = new MySqlCommand("""
            INSERT INTO resenas (
                id, empresa_id, autor_id, calificacion, titulo, pros, contras,
                puesto, ubicacion, situacion_laboral, recomienda, aprueba_director,
                perspectiva, estado_moderacion, fecha_publicacion
            ) VALUES (
                @id, @companyId, @userId, @rating, @title, @pros, @cons,
                @jobTitle, @location, @employmentStatus, @recommends, @approvesCeo,
                @outlook, 'pendiente', UTC_DATE()
            )
            """, connection);
        command.Parameters.AddWithValue("@id", id);
        command.Parameters.AddWithValue("@companyId", companyId);
        command.Parameters.AddWithValue("@userId", session.Account.Id);
        command.Parameters.Add("@rating", MySqlDbType.Byte).Value = request.Rating;
        command.Parameters.AddWithValue("@title", request.Title!.Trim());
        command.Parameters.AddWithValue("@pros", request.Pros!.Trim());
        command.Parameters.AddWithValue("@cons", request.Cons!.Trim());
        command.Parameters.AddWithValue("@jobTitle", request.JobTitle!.Trim());
        command.Parameters.AddWithValue("@location", request.Location!.Trim());
        command.Parameters.AddWithValue("@employmentStatus", request.EmploymentStatus == "current" ? "actual" : "anterior");
        command.Parameters.AddWithValue("@recommends", request.Recommends);
        command.Parameters.AddWithValue("@approvesCeo", request.ApprovesCeo);
        command.Parameters.AddWithValue("@outlook", request.Outlook switch
        {
            "positive" => "positiva",
            "negative" => "negativa",
            _ => "neutral",
        });
        await command.ExecuteNonQueryAsync(cancellationToken);

        var created = new ReviewRow(
            id, companyId, request.Rating, request.Title.Trim(), request.Pros.Trim(), request.Cons.Trim(),
            request.JobTitle.Trim(), request.Location.Trim(), request.EmploymentStatus!, request.Recommends,
            request.ApprovesCeo, request.Outlook!, 0, DateTime.UtcNow, "pendiente");
        return Results.Created("/api/reviews/mine", ToReviewDto(created, company));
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

static Dictionary<string, string> ValidateReview(CreateReviewRequest request)
{
    var errors = new Dictionary<string, string>();
    if (string.IsNullOrWhiteSpace(request.CompanyId) || request.CompanyId.Trim().Length > 36)
        errors["companyId"] = "Selecciona una empresa válida.";
    if (request.Rating is < 1 or > 5)
        errors["rating"] = "Selecciona una calificación del 1 al 5.";
    if (string.IsNullOrWhiteSpace(request.Title) || request.Title.Trim().Length > 180)
        errors["title"] = "Escribe un título de hasta 180 caracteres.";
    if (string.IsNullOrWhiteSpace(request.Pros) || request.Pros.Trim().Length > 3000)
        errors["pros"] = "Describe lo positivo en hasta 3000 caracteres.";
    if (string.IsNullOrWhiteSpace(request.Cons) || request.Cons.Trim().Length > 3000)
        errors["cons"] = "Describe lo que podría mejorar en hasta 3000 caracteres.";
    if (string.IsNullOrWhiteSpace(request.JobTitle) || request.JobTitle.Trim().Length > 150)
        errors["jobTitle"] = "Escribe un puesto de hasta 150 caracteres.";
    if (string.IsNullOrWhiteSpace(request.Location) || request.Location.Trim().Length > 120)
        errors["location"] = "Escribe una ubicación general de hasta 120 caracteres.";
    if (request.EmploymentStatus is not ("current" or "former"))
        errors["employmentStatus"] = "Selecciona una situación laboral válida.";
    if (request.Outlook is not ("positive" or "neutral" or "negative"))
        errors["outlook"] = "Selecciona una perspectiva válida.";
    return errors;
}

static ReviewRow ReadReview(MySqlDataReader reader) => new(
    reader.GetString("id"),
    reader.GetString("empresa_id"),
    reader.GetByte("calificacion"),
    reader.GetString("titulo"),
    reader.GetString("pros"),
    reader.GetString("contras"),
    reader.GetString("puesto"),
    reader.GetString("ubicacion"),
    reader.GetString("situacion_laboral"),
    reader.GetBoolean("recomienda"),
    reader.GetBoolean("aprueba_director"),
    reader.GetString("perspectiva"),
    reader.GetInt32("votos_util"),
    DateTime.SpecifyKind(reader.GetDateTime("fecha_publicacion"), DateTimeKind.Utc),
    reader.GetString("estado_moderacion"));

static ReviewDto ToReviewDto(ReviewRow row, CompanySummary? company) => new(
    row.Id,
    row.CompanyId,
    company?.Name ?? "Empresa",
    company?.Slug ?? string.Empty,
    row.Rating,
    row.Title,
    row.Pros,
    row.Cons,
    row.JobTitle,
    row.Location,
    row.EmploymentStatus == "actual" ? "current" : "former",
    row.Recommends,
    row.ApprovesCeo,
    row.Outlook switch { "positiva" => "positive", "negativa" => "negative", _ => "neutral" },
    row.HelpfulCount,
    row.CreatedAt.ToString("yyyy-MM-dd"),
    row.ModerationStatus switch { "aprobada" => "approved", "rechazada" => "rejected", _ => "pending" });

static async Task<MySqlConnection> OpenConnection(string? configuredConnectionString, CancellationToken cancellationToken)
{
    if (string.IsNullOrWhiteSpace(configuredConnectionString))
        throw new InvalidOperationException("ConnectionStrings:Default is not configured.");
    var connection = new MySqlConnection(configuredConnectionString);
    await connection.OpenAsync(cancellationToken);
    return connection;
}

static string? Clean(string? value) => string.IsNullOrWhiteSpace(value) ? null : value.Trim();

static IResult Unauthenticated() => Results.Json(
    new ApiError("unauthenticated", "Inicia sesión para continuar."),
    statusCode: StatusCodes.Status401Unauthorized);
static IResult IdentityUnavailable() => Results.Json(
    new ApiError("identity_unavailable", "No se pudo validar tu sesión en este momento."),
    statusCode: StatusCodes.Status503ServiceUnavailable);
static IResult CompanyUnavailable() => Results.Json(
    new ApiError("companies_unavailable", "No se pudo consultar la empresa en este momento."),
    statusCode: StatusCodes.Status503ServiceUnavailable);
static IResult DatabaseUnavailable() => Results.Json(
    new ApiError("database_unavailable", "No se pudieron consultar las reseñas en este momento."),
    statusCode: StatusCodes.Status503ServiceUnavailable);
static IResult NotFound(string message) => Results.Json(
    new ApiError("not_found", message),
    statusCode: StatusCodes.Status404NotFound);
static IResult ValidationFailure(Dictionary<string, string> errors) => Results.Json(
    new ApiError("validation_error", "Revisa los datos de la reseña.", errors),
    statusCode: StatusCodes.Status400BadRequest);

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
internal sealed record SessionLookup(IdentityAccount? Account, bool Unavailable);
internal sealed record CreateReviewRequest(
    string? CompanyId, int Rating, string? Title, string? Pros, string? Cons,
    string? JobTitle, string? Location, string? EmploymentStatus, bool Recommends,
    bool ApprovesCeo, string? Outlook);
internal sealed record ReviewRow(
    string Id, string CompanyId, int Rating, string Title, string Pros, string Cons,
    string JobTitle, string Location, string EmploymentStatus, bool Recommends,
    bool ApprovesCeo, string Outlook, int HelpfulCount, DateTime CreatedAt, string ModerationStatus);
internal sealed record ReviewDto(
    string Id, string CompanyId, string CompanyName, string CompanySlug, int Rating,
    string Title, string Pros, string Cons, string JobTitle, string Location,
    string EmploymentStatus, bool Recommends, bool ApprovesCeo, string Outlook,
    int HelpfulCount, string CreatedAt, string ModerationStatus);
internal sealed record ApiError(string Code, string Message, Dictionary<string, string>? FieldErrors = null);
