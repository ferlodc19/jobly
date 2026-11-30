using System.Data;
using MySqlConnector;

var builder = WebApplication.CreateBuilder(args);
var connectionString = builder.Configuration.GetConnectionString("Default");

var app = builder.Build();

app.MapGet("/health", () => Results.Ok(new { service = "Companies", status = "ok" }));

var api = app.MapGroup("/api/companies");
api.MapGet("/ping", () => Results.Ok(new { service = "Companies", message = "pong" }));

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
            SELECT e.id, e.slug, e.nombre, e.url_logo, e.sector, e.sede, e.tamano,
                   e.anio_fundacion, e.tipo_empresa, e.sitio_web, e.calificacion,
                   e.pct_recomienda, e.pct_aprueba_director,
                   e.cal_cultura, e.cal_diversidad, e.cal_conciliacion,
                   e.cal_direccion, e.cal_sueldo, e.cal_carrera,
                   e.total_resenas, e.total_vacantes, e.total_sueldos, e.total_entrevistas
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
        await using var command = new MySqlCommand("""
            SELECT e.id, e.slug, e.nombre, e.url_logo, e.sector, e.sede, e.tamano,
                   e.anio_fundacion, e.tipo_empresa, e.sitio_web, e.calificacion,
                   e.pct_recomienda, e.pct_aprueba_director,
                   e.cal_cultura, e.cal_diversidad, e.cal_conciliacion,
                   e.cal_direccion, e.cal_sueldo, e.cal_carrera,
                   e.total_resenas, e.total_vacantes, e.total_sueldos, e.total_entrevistas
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

static IResult DatabaseUnavailable() => Results.Json(
    new ApiError("database_unavailable", "No se pudo consultar el catálogo en este momento."),
    statusCode: StatusCodes.Status503ServiceUnavailable);

static IResult NotFound(string message) => Results.Json(
    new ApiError("not_found", message),
    statusCode: StatusCodes.Status404NotFound);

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
internal sealed record ApiError(string Code, string Message);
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
