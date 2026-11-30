using System.Data;
using System.Net.Http.Json;
using System.Text.Json;
using MySqlConnector;

var builder = WebApplication.CreateBuilder(args);
var connectionString = builder.Configuration.GetConnectionString("Default");
var companiesBaseUrl = builder.Configuration["Services:CompaniesBaseUrl"] ?? "http://localhost:5102";
builder.Services.AddHttpClient("Companies", client =>
{
    client.BaseAddress = new Uri($"{companiesBaseUrl.TrimEnd('/')}/", UriKind.Absolute);
    client.Timeout = TimeSpan.FromSeconds(5);
});

var app = builder.Build();

app.MapGet("/health", () => Results.Ok(new { service = "Jobs", status = "ok" }));

var api = app.MapGroup("/api/jobs");
api.MapGet("/ping", () => Results.Ok(new { service = "Jobs", message = "pong" }));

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
