using System.Net.Http.Json;
using MySqlConnector;

var builder = WebApplication.CreateBuilder(args);
var connectionString = builder.Configuration.GetConnectionString("Default");
var identityBaseUrl = builder.Configuration["Services:IdentityBaseUrl"] ?? "http://localhost:5101";
var companiesBaseUrl = builder.Configuration["Services:CompaniesBaseUrl"] ?? "http://localhost:5102";
builder.Services.AddHttpClient("Identity", client =>
{
    client.BaseAddress = new Uri($"{identityBaseUrl.TrimEnd('/')}/", UriKind.Absolute);
    client.Timeout = TimeSpan.FromSeconds(5);
});
builder.Services.AddHttpClient("Companies", client =>
{
    client.BaseAddress = new Uri($"{companiesBaseUrl.TrimEnd('/')}/", UriKind.Absolute);
    client.Timeout = TimeSpan.FromSeconds(5);
});

var app = builder.Build();
app.MapGet("/health", () => Results.Ok(new { service = "Salaries", status = "ok" }));
var api = app.MapGroup("/api/salaries");
api.MapGet("/ping", () => Results.Ok(new { service = "Salaries", message = "pong" }));

api.MapGet("/", async (string? q, string? location, string? companyId, string? period, CancellationToken cancellationToken) =>
{
    var cleanQuery = Clean(q);
    var cleanLocation = Clean(location);
    var cleanCompany = Clean(companyId);
    var requestedPeriod = Clean(period)?.ToLowerInvariant() ?? "monthly";
    if (requestedPeriod is not ("monthly" or "annual"))
        return ValidationFailure(new Dictionary<string, string> { ["period"] = "Selecciona monthly o annual." });
    if (cleanCompany?.Length > 36)
        return ValidationFailure(new Dictionary<string, string> { ["companyId"] = "El identificador de empresa no es válido." });

    try
    {
        var reports = new List<SalaryRow>();
        await using var connection = await OpenConnection(connectionString, cancellationToken);
        await using var command = new MySqlCommand("""
            SELECT s.id, s.empresa_id, s.puesto, s.ubicacion, s.anios_experiencia,
                   s.sueldo_base, s.pago_adicional, s.periodo, s.fecha_reporte
            FROM sueldos s
            WHERE s.moderation_status='approved'
              AND (@q IS NULL OR s.puesto LIKE CONCAT('%',@q,'%'))
              AND (@location IS NULL OR s.ubicacion LIKE CONCAT('%',@location,'%'))
              AND (@companyId IS NULL OR s.empresa_id=@companyId)
            ORDER BY s.fecha_reporte DESC, s.id DESC LIMIT 1000
            """, connection);
        command.Parameters.AddWithValue("@q", (object?)cleanQuery ?? DBNull.Value);
        command.Parameters.AddWithValue("@location", (object?)cleanLocation ?? DBNull.Value);
        command.Parameters.AddWithValue("@companyId", (object?)cleanCompany ?? DBNull.Value);
        await using var reader = await command.ExecuteReaderAsync(cancellationToken);
        while (await reader.ReadAsync(cancellationToken)) reports.Add(ReadSalary(reader));
        var items = reports.Select(row => ToSalaryDto(row, requestedPeriod)).ToArray();
        var amounts = items.Select(item => item.TotalCompensation).ToArray();
        var summary = new SalarySummary(amounts.Length == 0 ? 0 : amounts.Min(), amounts.Length == 0 ? 0 : decimal.Round(amounts.Average(), 2), amounts.Length == 0 ? 0 : amounts.Max(), amounts.Length);
        return Results.Ok(new SalarySearchResult(items, summary, requestedPeriod));
    }
    catch (MySqlException) { return DatabaseUnavailable(); }
    catch (InvalidOperationException) { return DatabaseUnavailable(); }
});

api.MapPost("/", async (CreateSalaryRequest request, HttpContext context, IHttpClientFactory clients, CancellationToken cancellationToken) =>
{
    var userId = TrustedUserId(context);
    if (userId is null) return Unauthenticated();
    var errors = ValidateSalary(request);
    if (errors.Count > 0) return ValidationFailure(errors);
    try
    {
        if (!await CompanyExistsAsync(clients, request.CompanyId!.Trim(), cancellationToken)) return NotFound("No encontramos esa empresa.");
    }
    catch (HttpRequestException) { return CompanyUnavailable(); }
    catch (TaskCanceledException) when (!cancellationToken.IsCancellationRequested) { return CompanyUnavailable(); }
    catch (System.Text.Json.JsonException) { return CompanyUnavailable(); }

    var id = Guid.NewGuid().ToString();
    try
    {
        await using var connection = await OpenConnection(connectionString, cancellationToken);
        await using var command = new MySqlCommand("""
            INSERT INTO sueldos (id, empresa_id, autor_id, puesto, ubicacion, anios_experiencia,
                sueldo_base, pago_adicional, periodo, fecha_reporte, moderation_status)
            VALUES (@id,@companyId,@userId,@jobTitle,@location,@experience,@base,@additional,@period,CURRENT_DATE(),'pending')
            """, connection);
        command.Parameters.AddWithValue("@id", id);
        command.Parameters.AddWithValue("@companyId", request.CompanyId!.Trim());
        command.Parameters.AddWithValue("@userId", userId);
        command.Parameters.AddWithValue("@jobTitle", request.JobTitle!.Trim());
        command.Parameters.AddWithValue("@location", request.Location!.Trim());
        command.Parameters.AddWithValue("@experience", request.YearsExperience);
        command.Parameters.AddWithValue("@base", request.BasePay);
        command.Parameters.AddWithValue("@additional", request.AdditionalCompensation);
        command.Parameters.AddWithValue("@period", request.Period == "annual" ? "anual" : "mensual");
        await command.ExecuteNonQueryAsync(cancellationToken);
        return Results.Created($"/api/salaries/{id}", new { id, status = "pending", message = "El reporte quedó enviado a revisión." });
    }
    catch (MySqlException) { return DatabaseUnavailable(); }
    catch (InvalidOperationException) { return DatabaseUnavailable(); }
});

api.MapGet("/pending", async (HttpContext context, IHttpClientFactory clients, CancellationToken cancellationToken) =>
{
    var userId = TrustedUserId(context);
    if (userId is null) return Unauthenticated();
    var role = await GetRoleAsync(clients, userId, cancellationToken);
    if (role.Error) return IdentityUnavailable();
    if (role.Role is not ("moderator" or "admin")) return Forbidden();
    try
    {
        var rows = new List<SalaryRow>();
        await using var connection = await OpenConnection(connectionString, cancellationToken);
        await using var command = new MySqlCommand("""
            SELECT id, empresa_id, puesto, ubicacion, anios_experiencia, sueldo_base, pago_adicional, periodo, fecha_reporte
            FROM sueldos WHERE moderation_status='pending' ORDER BY fecha_reporte ASC,id ASC
            """, connection);
        await using var reader = await command.ExecuteReaderAsync(cancellationToken);
        while (await reader.ReadAsync(cancellationToken)) rows.Add(ReadSalary(reader));
        return Results.Ok(rows.Select(row => ToSalaryDto(row, row.Period)).ToArray());
    }
    catch (MySqlException) { return DatabaseUnavailable(); }
    catch (InvalidOperationException) { return DatabaseUnavailable(); }
});

api.MapPatch("/{id}/moderation", async (string id, SalaryModerationRequest request, HttpContext context, IHttpClientFactory clients, CancellationToken cancellationToken) =>
{
    var userId = TrustedUserId(context);
    if (userId is null) return Unauthenticated();
    if (request.Status is not ("approved" or "rejected")) return ValidationFailure(new Dictionary<string, string> { ["status"] = "Selecciona approved o rejected." });
    var role = await GetRoleAsync(clients, userId, cancellationToken);
    if (role.Error) return IdentityUnavailable();
    if (role.Role is not ("moderator" or "admin")) return Forbidden();
    try
    {
        await using var connection = await OpenConnection(connectionString, cancellationToken);
        await using var command = new MySqlCommand("UPDATE sueldos SET moderation_status=@status WHERE id=@id AND moderation_status='pending'", connection);
        command.Parameters.AddWithValue("@status", request.Status);
        command.Parameters.AddWithValue("@id", id);
        if (await command.ExecuteNonQueryAsync(cancellationToken) == 0)
        {
            await using var exists = new MySqlCommand("SELECT moderation_status FROM sueldos WHERE id=@id", connection);
            exists.Parameters.AddWithValue("@id", id);
            var current = await exists.ExecuteScalarAsync(cancellationToken);
            if (current is null) return NotFound("No encontramos ese reporte.");
            if (!string.Equals(Convert.ToString(current), request.Status, StringComparison.Ordinal))
                return Results.Json(new ApiError("already_moderated", "El reporte ya fue moderado."), statusCode: StatusCodes.Status409Conflict);
        }
        return Results.Ok(new { id, status = request.Status });
    }
    catch (MySqlException) { return DatabaseUnavailable(); }
    catch (InvalidOperationException) { return DatabaseUnavailable(); }
});

app.Run();

static string? Clean(string? value)
{
    var cleaned = value?.Trim();
    return string.IsNullOrWhiteSpace(cleaned) ? null : cleaned;
}

static async Task<MySqlConnection> OpenConnection(string? value, CancellationToken cancellationToken)
{
    if (string.IsNullOrWhiteSpace(value)) throw new InvalidOperationException("ConnectionStrings:Default is not configured.");
    var connection = new MySqlConnection(value);
    await connection.OpenAsync(cancellationToken);
    return connection;
}

static SalaryRow ReadSalary(MySqlDataReader reader) => new(
    reader.GetString("id"), reader.GetString("empresa_id"), reader.GetString("puesto"), reader.GetString("ubicacion"),
    reader.GetString("anios_experiencia"), Convert.ToDecimal(reader.GetValue(reader.GetOrdinal("sueldo_base"))),
    Convert.ToDecimal(reader.GetValue(reader.GetOrdinal("pago_adicional"))), reader.GetString("periodo"),
    DateTime.SpecifyKind(reader.GetDateTime("fecha_reporte"), DateTimeKind.Utc).ToString("yyyy-MM-dd"));

static SalaryReportDto ToSalaryDto(SalaryRow row, string requestedPeriod)
{
    var monthlyBase = row.Period == "anual" ? row.BasePay / 12m : row.BasePay;
    var monthlyAdditional = row.Period == "anual" ? row.Additional / 12m : row.Additional;
    var factor = requestedPeriod == "annual" ? 12m : 1m;
    return new SalaryReportDto(row.Id, row.CompanyId, row.JobTitle, row.Location, row.YearsExperience,
        decimal.Round(monthlyBase * factor, 2), decimal.Round(monthlyAdditional * factor, 2), requestedPeriod,
        decimal.Round((monthlyBase + monthlyAdditional) * factor, 2), row.ReportedAt);
}

static Dictionary<string, string> ValidateSalary(CreateSalaryRequest request)
{
    var errors = new Dictionary<string, string>();
    if (string.IsNullOrWhiteSpace(request.CompanyId) || request.CompanyId.Trim().Length > 36) errors["companyId"] = "Selecciona una empresa.";
    if (string.IsNullOrWhiteSpace(request.JobTitle) || request.JobTitle.Trim().Length > 150) errors["jobTitle"] = "Escribe un puesto de hasta 150 caracteres.";
    if (string.IsNullOrWhiteSpace(request.Location) || request.Location.Trim().Length > 120) errors["location"] = "Escribe una ubicación general de hasta 120 caracteres.";
    if (request.YearsExperience is not ("0-2" or "3-5" or "6+")) errors["yearsExperience"] = "Selecciona 0-2, 3-5 o 6+.";
    if (request.BasePay <= 0 || request.BasePay > 2_000_000) errors["basePay"] = "El sueldo debe estar entre 1 y 2,000,000 MXN.";
    if (request.AdditionalCompensation < 0 || request.AdditionalCompensation > 2_000_000) errors["additionalCompensation"] = "La compensación adicional debe ser de 0 a 2,000,000 MXN.";
    if (request.Period is not ("monthly" or "annual")) errors["period"] = "Selecciona monthly o annual.";
    return errors;
}

static async Task<bool> CompanyExistsAsync(IHttpClientFactory clients, string id, CancellationToken cancellationToken)
{
    var client = clients.CreateClient("Companies");
    using var response = await client.GetAsync($"internal/companies/summaries?ids={Uri.EscapeDataString(id)}", cancellationToken);
    response.EnsureSuccessStatusCode();
    var companies = await response.Content.ReadFromJsonAsync<CompanySummary[]>(cancellationToken: cancellationToken) ?? [];
    return companies.Any(company => company.Id == id);
}

static async Task<RoleLookup> GetRoleAsync(IHttpClientFactory clients, string userId, CancellationToken cancellationToken)
{
    try
    {
        using var request = new HttpRequestMessage(HttpMethod.Get, "api/identity/role");
        request.Headers.TryAddWithoutValidation("X-User-Id", userId);
        using var response = await clients.CreateClient("Identity").SendAsync(request, cancellationToken);
        if (!response.IsSuccessStatusCode) return new RoleLookup(null, response.StatusCode != System.Net.HttpStatusCode.Forbidden);
        var role = await response.Content.ReadFromJsonAsync<RoleDto>(cancellationToken: cancellationToken);
        return new RoleLookup(role?.Role, role is null);
    }
    catch (HttpRequestException) { return new RoleLookup(null, true); }
    catch (System.Text.Json.JsonException) { return new RoleLookup(null, true); }
    catch (TaskCanceledException) when (!cancellationToken.IsCancellationRequested) { return new RoleLookup(null, true); }
}

static string? TrustedUserId(HttpContext context)
{
    var id = context.Request.Headers["X-User-Id"].FirstOrDefault()?.Trim();
    return string.IsNullOrWhiteSpace(id) || id.Length > 36 ? null : id;
}

static IResult Unauthenticated() => Results.Json(new ApiError("unauthenticated", "Inicia sesión para continuar."), statusCode: StatusCodes.Status401Unauthorized);
static IResult Forbidden() => Results.Json(new ApiError("forbidden", "Tu cuenta no tiene permisos de moderación."), statusCode: StatusCodes.Status403Forbidden);
static IResult NotFound(string message) => Results.Json(new ApiError("not_found", message), statusCode: StatusCodes.Status404NotFound);
static IResult CompanyUnavailable() => Results.Json(new ApiError("companies_unavailable", "No se pudo validar la empresa."), statusCode: StatusCodes.Status503ServiceUnavailable);
static IResult IdentityUnavailable() => Results.Json(new ApiError("identity_unavailable", "No se pudo validar el rol."), statusCode: StatusCodes.Status503ServiceUnavailable);
static IResult DatabaseUnavailable() => Results.Json(new ApiError("database_unavailable", "No se pudieron consultar los sueldos."), statusCode: StatusCodes.Status503ServiceUnavailable);
static IResult ValidationFailure(Dictionary<string, string> errors) => Results.Json(new ApiError("validation_error", "Revisa los datos del reporte.", errors), statusCode: StatusCodes.Status400BadRequest);

internal sealed record CreateSalaryRequest(string? CompanyId, string? JobTitle, string? Location, string? YearsExperience, int BasePay, int AdditionalCompensation, string? Period);
internal sealed record SalaryModerationRequest(string? Status);
internal sealed record SalaryRow(string Id, string CompanyId, string JobTitle, string Location, string YearsExperience, decimal BasePay, decimal Additional, string Period, string ReportedAt);
internal sealed record SalaryReportDto(string Id, string CompanyId, string JobTitle, string Location, string YearsExperience, decimal BasePay, decimal AdditionalCompensation, string Period, decimal TotalCompensation, string ReportedAt);
internal sealed record SalarySummary(decimal Min, decimal Avg, decimal Max, int Count);
internal sealed record SalarySearchResult(IReadOnlyList<SalaryReportDto> Items, SalarySummary Summary, string Period);
internal sealed record CompanySummary(string Id, string Slug, string Name);
internal sealed record RoleDto(string Role);
internal sealed record RoleLookup(string? Role, bool Error);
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
