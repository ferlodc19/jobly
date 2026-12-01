using System.Data;
using System.Net.Http.Json;
using System.Text.Json;
using System.Net.Mail;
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
builder.Services.AddHttpClient("IdentityInternal", client =>
{
    client.BaseAddress = new Uri($"{identityBaseUrl.TrimEnd('/')}/", UriKind.Absolute);
    client.Timeout = TimeSpan.FromSeconds(5);
});

var app = builder.Build();

app.MapGet("/health", () => Results.Ok(new { service = "Jobs", status = "ok" }));

var api = app.MapGroup("/api/jobs");
api.MapGet("/ping", () => Results.Ok(new { service = "Jobs", message = "pong" }));

api.MapGet("/alerts", async (HttpContext context, CancellationToken cancellationToken) =>
{
    var userId = TrustedUserId(context);
    if (userId is null) return Unauthenticated();
    try
    {
        var rows = new List<JobAlertDto>();
        await using var connection = await OpenConnection(connectionString, cancellationToken);
        await using var command = new MySqlCommand("SELECT id, consulta, ubicacion, modalidad, frecuencia, activa, creado_en FROM alertas_empleo WHERE usuario_id=@userId ORDER BY creado_en DESC", connection);
        command.Parameters.AddWithValue("@userId", userId);
        await using var reader = await command.ExecuteReaderAsync(cancellationToken);
        while (await reader.ReadAsync(cancellationToken)) rows.Add(new JobAlertDto(
            reader.GetString("id"), NullableString(reader, "consulta"), NullableString(reader, "ubicacion"), NullableString(reader, "modalidad"),
            reader.GetString("frecuencia"), reader.GetBoolean("activa"), DateTime.SpecifyKind(reader.GetDateTime("creado_en"), DateTimeKind.Utc).ToString("O")));
        return Results.Ok(rows);
    }
    catch (MySqlException) { return DatabaseUnavailable(); }
    catch (InvalidOperationException) { return DatabaseUnavailable(); }
});

api.MapPost("/alerts", async (CreateJobAlertRequest request, HttpContext context, CancellationToken cancellationToken) =>
{
    var userId = TrustedUserId(context);
    if (userId is null) return Unauthenticated();
    var frequency = string.IsNullOrWhiteSpace(request.Frequency) ? "instant" : request.Frequency.Trim().ToLowerInvariant();
    var errors = ValidateAlert(request, frequency);
    if (errors.Count > 0) return ValidationFailure(errors);
    var id = Guid.NewGuid().ToString();
    try
    {
        await using var connection = await OpenConnection(connectionString, cancellationToken);
        await using var command = new MySqlCommand("INSERT INTO alertas_empleo (id, usuario_id, consulta, ubicacion, modalidad, frecuencia) VALUES (@id,@userId,@query,@location,@modality,@frequency)", connection);
        command.Parameters.AddWithValue("@id", id);
        command.Parameters.AddWithValue("@userId", userId);
        command.Parameters.AddWithValue("@query", (object?)Clean(request.Query) ?? DBNull.Value);
        command.Parameters.AddWithValue("@location", (object?)Clean(request.Location) ?? DBNull.Value);
        command.Parameters.AddWithValue("@modality", (object?)Clean(request.Modality) ?? DBNull.Value);
        command.Parameters.AddWithValue("@frequency", frequency);
        await command.ExecuteNonQueryAsync(cancellationToken);
        return Results.Created($"/api/jobs/alerts/{id}", new JobAlertDto(id, Clean(request.Query), Clean(request.Location), Clean(request.Modality), frequency, true, DateTime.UtcNow.ToString("O")));
    }
    catch (MySqlException) { return DatabaseUnavailable(); }
    catch (InvalidOperationException) { return DatabaseUnavailable(); }
});

api.MapDelete("/alerts/{id}", async (string id, HttpContext context, CancellationToken cancellationToken) =>
{
    var userId = TrustedUserId(context);
    if (userId is null) return Unauthenticated();
    try
    {
        await using var connection = await OpenConnection(connectionString, cancellationToken);
        await using var command = new MySqlCommand("DELETE FROM alertas_empleo WHERE id=@id AND usuario_id=@userId", connection);
        command.Parameters.AddWithValue("@id", id); command.Parameters.AddWithValue("@userId", userId);
        return await command.ExecuteNonQueryAsync(cancellationToken) == 0 ? Results.NotFound(new ApiError("alert_not_found", "No encontramos esa alerta.")) : Results.NoContent();
    }
    catch (MySqlException) { return DatabaseUnavailable(); }
    catch (InvalidOperationException) { return DatabaseUnavailable(); }
});

api.MapGet("/notifications", async (HttpContext context, CancellationToken cancellationToken) =>
{
    var userId = TrustedUserId(context);
    if (userId is null) return Unauthenticated();
    try
    {
        var rows = new List<JobNotificationDto>();
        await using var connection = await OpenConnection(connectionString, cancellationToken);
        await using var command = new MySqlCommand("SELECT id, tipo, titulo, mensaje, enlace, leida, creado_en FROM notificaciones WHERE usuario_id=@userId ORDER BY creado_en DESC LIMIT 50", connection);
        command.Parameters.AddWithValue("@userId", userId);
        await using var reader = await command.ExecuteReaderAsync(cancellationToken);
        while (await reader.ReadAsync(cancellationToken)) rows.Add(new JobNotificationDto(reader.GetString("id"), reader.GetString("tipo"), reader.GetString("titulo"), reader.GetString("mensaje"), NullableString(reader, "enlace"), reader.GetBoolean("leida"), DateTime.SpecifyKind(reader.GetDateTime("creado_en"), DateTimeKind.Utc).ToString("O")));
        return Results.Ok(new { items = rows, unreadCount = rows.Count(item => !item.Read) });
    }
    catch (MySqlException) { return DatabaseUnavailable(); }
    catch (InvalidOperationException) { return DatabaseUnavailable(); }
});

api.MapPatch("/notifications/{id}/read", async (string id, HttpContext context, CancellationToken cancellationToken) =>
{
    var userId = TrustedUserId(context);
    if (userId is null) return Unauthenticated();
    try
    {
        await using var connection = await OpenConnection(connectionString, cancellationToken);
        await using var command = new MySqlCommand("UPDATE notificaciones SET leida=TRUE WHERE id=@id AND usuario_id=@userId", connection);
        command.Parameters.AddWithValue("@id", id); command.Parameters.AddWithValue("@userId", userId);
        if (await command.ExecuteNonQueryAsync(cancellationToken) == 0) return Results.NotFound(new ApiError("notification_not_found", "No encontramos esa notificación."));
        return Results.NoContent();
    }
    catch (MySqlException) { return DatabaseUnavailable(); }
    catch (InvalidOperationException) { return DatabaseUnavailable(); }
});

api.MapPatch("/notifications/read-all", async (HttpContext context, CancellationToken cancellationToken) =>
{
    var userId = TrustedUserId(context);
    if (userId is null) return Unauthenticated();
    try
    {
        await using var connection = await OpenConnection(connectionString, cancellationToken);
        await using var command = new MySqlCommand("UPDATE notificaciones SET leida=TRUE WHERE usuario_id=@userId AND leida=FALSE", connection);
        command.Parameters.AddWithValue("@userId", userId);
        await command.ExecuteNonQueryAsync(cancellationToken);
        return Results.NoContent();
    }
    catch (MySqlException) { return DatabaseUnavailable(); }
    catch (InvalidOperationException) { return DatabaseUnavailable(); }
});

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
            return NotFound("No se encontró la vacante solicitada.");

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
                       p.correo_contacto, p.cv_snapshot,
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
                    reader.GetString("correo_contacto"),
                    !reader.IsDBNull(reader.GetOrdinal("cv_snapshot")),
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
            application.ContactEmail,
            application.HasCvSnapshot,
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

    if (job is null) return NotFound("No se encontró la vacante solicitada.");
    if (job.Status != "open") return ApplicationConflict("job_closed", "Esta vacante ya no acepta postulaciones.");
    if (!string.IsNullOrWhiteSpace(job.ExternalUrl))
        return ApplicationConflict("external_application", "Esta vacante recibe postulaciones en el sitio de la empresa.");

    IdentityCv? savedCv;
    try
    {
        savedCv = request.AttachProfileCv
            ? await identity.GetCvAsync(session.Account.Id, cancellationToken)
            : null;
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
    if (request.AttachProfileCv && savedCv is null)
        return Results.Json(new ApiError("CV_REQUIRED", "Completa tu CV en tu perfil antes de postularte con CV de Jobly.", new Dictionary<string, string>()), statusCode: StatusCodes.Status422UnprocessableEntity);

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
    var cvSnapshot = savedCv is null ? null : JsonSerializer.Serialize(savedCv, JsonSerializerOptions.Web);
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
            return NotFound("No se encontró la vacante solicitada.");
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
        insert.Parameters.AddWithValue("@cvSnapshot", (object?)cvSnapshot ?? DBNull.Value);
        await insert.ExecuteNonQueryAsync(cancellationToken);
        await transaction.CommitAsync(cancellationToken);

        var createdAt = DateTime.UtcNow.ToString("O");
        var result = new JobApplicationDto(applicationId, id, "sent", createdAt, session.Account.Email, savedCv is not null, jobDto);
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

api.MapPost("/", async (
    CreateJobRequest request,
    HttpContext context,
    IHttpClientFactory clients,
    IConfiguration configuration,
    CancellationToken cancellationToken) =>
{
    var userId = TrustedUserId(context);
    if (userId is null) return Unauthenticated();
    var errors = ValidateCreateJob(request);
    if (errors.Count > 0) return ValidationFailure(errors);
    RecruiterCompany? company;
    try { company = await GetRecruiterCompanyAsync(clients, userId, cancellationToken); }
    catch (HttpRequestException) { return CompanyServiceUnavailable(); }
    catch (TaskCanceledException) when (!cancellationToken.IsCancellationRequested) { return CompanyServiceUnavailable(); }
    catch (JsonException) { return CompanyServiceUnavailable(); }
    if (company is null) return RecruiterCompanyRequired();

    var id = Guid.NewGuid().ToString();
    try
    {
        await using var connection = await OpenConnection(connectionString, cancellationToken);
        await using var command = new MySqlCommand("""
            INSERT INTO vacantes (id, empresa_id, titulo, ubicacion, modalidad, sueldo_min, sueldo_max,
                fuente_sueldo, candidatura_rapida, url_postulacion_externa, habilidades, buscamos, funciones, estado)
            VALUES (@id, @companyId, @title, @location, @modality, @salaryMin, @salaryMax,
                'empleador', TRUE, NULL, @skills, @lookingFor, @responsibilities, 'abierta')
            """, connection);
        command.Parameters.AddWithValue("@id", id);
        command.Parameters.AddWithValue("@companyId", company.Id);
        command.Parameters.AddWithValue("@title", request.Title!.Trim());
        command.Parameters.AddWithValue("@location", request.Location!.Trim());
        command.Parameters.AddWithValue("@modality", request.Modality);
        command.Parameters.AddWithValue("@salaryMin", (object?)request.SalaryMin ?? DBNull.Value);
        command.Parameters.AddWithValue("@salaryMax", (object?)request.SalaryMax ?? DBNull.Value);
        command.Parameters.AddWithValue("@skills", JsonSerializer.Serialize(CleanList(request.Skills)));
        command.Parameters.AddWithValue("@lookingFor", JsonSerializer.Serialize(CleanList(request.LookingFor)));
        command.Parameters.AddWithValue("@responsibilities", JsonSerializer.Serialize(CleanList(request.Responsibilities)));
        await command.ExecuteNonQueryAsync(cancellationToken);
        try
        {
            await NotifyMatchingAlertSubscribersAsync(connectionString, clients, configuration, id, request.Title!.Trim(), request.Location!.Trim(), request.Modality!, CleanList(request.Skills), app.Logger, cancellationToken);
        }
        catch (Exception exception) when (exception is MySqlException or HttpRequestException or InvalidOperationException)
        {
            app.Logger.LogWarning(exception, "Could not deliver alert notifications for newly published job {JobId}", id);
        }
        var created = new JobDto(id, request.Title!.Trim(), request.Location!.Trim(),
            new CompanySummaryDto(company.Id, company.Slug, company.Name, company.LogoUrl, company.Rating, company.Industry, company.Hq, company.Size),
            request.Modality!, request.SalaryMin, request.SalaryMax, "employer", true, null,
            CleanList(request.Skills), CleanList(request.LookingFor), CleanList(request.Responsibilities), DateTime.UtcNow.ToString("O"), "open");
        return Results.Created($"/api/jobs/{id}", created);
    }
    catch (MySqlException) { return DatabaseUnavailable(); }
    catch (InvalidOperationException) { return DatabaseUnavailable(); }
});

api.MapGet("/manage", async (HttpContext context, IHttpClientFactory clients, CancellationToken cancellationToken) =>
{
    var userId = TrustedUserId(context);
    if (userId is null) return Unauthenticated();
    RecruiterCompany? company;
    try { company = await GetRecruiterCompanyAsync(clients, userId, cancellationToken); }
    catch (HttpRequestException) { return CompanyServiceUnavailable(); }
    catch (TaskCanceledException) when (!cancellationToken.IsCancellationRequested) { return CompanyServiceUnavailable(); }
    catch (JsonException) { return CompanyServiceUnavailable(); }
    if (company is null) return RecruiterCompanyRequired();
    try
    {
        var rows = new List<(JobRow Job, int ApplicationsCount)>();
        await using var connection = await OpenConnection(connectionString, cancellationToken);
        await using var command = new MySqlCommand("""
            SELECT v.id, v.empresa_id, v.titulo, v.ubicacion, v.modalidad, v.sueldo_min, v.sueldo_max,
                   v.fuente_sueldo, v.candidatura_rapida, v.url_postulacion_externa, v.habilidades,
                   v.buscamos, v.funciones, v.publicada_en, v.estado, COUNT(p.id) AS applications_count
            FROM vacantes v LEFT JOIN postulaciones p ON p.vacante_id = v.id
            WHERE v.empresa_id = @companyId
            GROUP BY v.id ORDER BY v.publicada_en DESC, v.id DESC
            """, connection);
        command.Parameters.AddWithValue("@companyId", company.Id);
        await using var reader = await command.ExecuteReaderAsync(cancellationToken);
        while (await reader.ReadAsync(cancellationToken))
            rows.Add((ReadJobRow(reader), Convert.ToInt32(reader.GetValue(reader.GetOrdinal("applications_count")))));
        var items = await AddCompanySummariesAsync(rows.Select(row => row.Job).ToArray(), clients, cancellationToken);
        return Results.Ok(rows.Select((row, index) => new ManagedJobDto(items[index], row.ApplicationsCount)).ToArray());
    }
    catch (MySqlException) { return DatabaseUnavailable(); }
    catch (InvalidOperationException) { return DatabaseUnavailable(); }
    catch (HttpRequestException) { return CompanyServiceUnavailable(); }
    catch (TaskCanceledException) when (!cancellationToken.IsCancellationRequested) { return CompanyServiceUnavailable(); }
    catch (JsonException) { return CompanyServiceUnavailable(); }
});

api.MapPatch("/{id}/status", async (string id, JobStatusRequest request, HttpContext context, IHttpClientFactory clients, CancellationToken cancellationToken) =>
{
    var userId = TrustedUserId(context);
    if (userId is null) return Unauthenticated();
    var databaseStatus = ToDatabaseJobStatus(request.Status);
    if (databaseStatus is null) return ValidationFailure(new Dictionary<string, string> { ["status"] = "Selecciona open, paused o closed." });
    RecruiterCompany? company;
    try { company = await GetRecruiterCompanyAsync(clients, userId, cancellationToken); }
    catch (HttpRequestException) { return CompanyServiceUnavailable(); }
    catch (TaskCanceledException) when (!cancellationToken.IsCancellationRequested) { return CompanyServiceUnavailable(); }
    catch (JsonException) { return CompanyServiceUnavailable(); }
    if (company is null) return RecruiterCompanyRequired();
    try
    {
        await using var connection = await OpenConnection(connectionString, cancellationToken);
        await using var update = new MySqlCommand("UPDATE vacantes SET estado=@status WHERE id=@jobId AND empresa_id=@companyId", connection);
        update.Parameters.AddWithValue("@status", databaseStatus);
        update.Parameters.AddWithValue("@jobId", id);
        update.Parameters.AddWithValue("@companyId", company.Id);
        if (await update.ExecuteNonQueryAsync(cancellationToken) == 0)
        {
            await using var exists = new MySqlCommand("SELECT empresa_id FROM vacantes WHERE id=@jobId", connection);
            exists.Parameters.AddWithValue("@jobId", id);
            var owner = await exists.ExecuteScalarAsync(cancellationToken);
            if (owner is null) return NotFound("No se encontró la vacante solicitada.");
            if (!string.Equals(Convert.ToString(owner), company.Id, StringComparison.Ordinal)) return Forbidden();
        }
        return Results.Ok(new { id, status = request.Status!.Trim().ToLowerInvariant() });
    }
    catch (MySqlException) { return DatabaseUnavailable(); }
    catch (InvalidOperationException) { return DatabaseUnavailable(); }
});

api.MapGet("/{id}/applications", async (string id, HttpContext context, IHttpClientFactory clients, CancellationToken cancellationToken) =>
{
    var userId = TrustedUserId(context);
    if (userId is null) return Unauthenticated();
    RecruiterCompany? company;
    try { company = await GetRecruiterCompanyAsync(clients, userId, cancellationToken); }
    catch (HttpRequestException) { return CompanyServiceUnavailable(); }
    catch (TaskCanceledException) when (!cancellationToken.IsCancellationRequested) { return CompanyServiceUnavailable(); }
    catch (JsonException) { return CompanyServiceUnavailable(); }
    if (company is null) return RecruiterCompanyRequired();
    try
    {
        await using var connection = await OpenConnection(connectionString, cancellationToken);
        await using var ownership = new MySqlCommand("SELECT empresa_id FROM vacantes WHERE id=@jobId", connection);
        ownership.Parameters.AddWithValue("@jobId", id);
        var owner = await ownership.ExecuteScalarAsync(cancellationToken);
        if (owner is null) return NotFound("No se encontró la vacante solicitada.");
        if (!string.Equals(Convert.ToString(owner), company.Id, StringComparison.Ordinal)) return Forbidden();
        var items = new List<ManagedApplicationDto>();
        await using var command = new MySqlCommand("""
            SELECT id, estado, postulada_en, correo_contacto, telefono_contacto, carta_presentacion, cv_snapshot
            FROM postulaciones WHERE vacante_id=@jobId ORDER BY postulada_en DESC, id DESC
            """, connection);
        command.Parameters.AddWithValue("@jobId", id);
        await using var reader = await command.ExecuteReaderAsync(cancellationToken);
        while (await reader.ReadAsync(cancellationToken))
        {
            var snapshot = NullableString(reader, "cv_snapshot");
            JsonElement? cv = snapshot is null ? null : JsonDocument.Parse(snapshot).RootElement.Clone();
            items.Add(new ManagedApplicationDto(reader.GetString("id"), ToApplicationStatus(reader.GetString("estado")),
                DateTime.SpecifyKind(reader.GetDateTime("postulada_en"), DateTimeKind.Utc).ToString("O"),
                reader.GetString("correo_contacto"), NullableString(reader, "telefono_contacto"),
                NullableString(reader, "carta_presentacion"), cv));
        }
        return Results.Ok(items);
    }
    catch (MySqlException) { return DatabaseUnavailable(); }
    catch (InvalidOperationException) { return DatabaseUnavailable(); }
    catch (JsonException) { return DatabaseUnavailable(); }
});

api.MapPatch("/{id}/applications/{applicationId}/status", async (
    string id, string applicationId, ApplicationStatusRequest request, HttpContext context,
    IHttpClientFactory clients, CancellationToken cancellationToken) =>
{
    var userId = TrustedUserId(context);
    if (userId is null) return Unauthenticated();
    var databaseStatus = ToDatabaseApplicationStatus(request.Status);
    if (databaseStatus is null) return ValidationFailure(new Dictionary<string, string> { ["status"] = "Estado de postulación no permitida." });
    RecruiterCompany? company;
    try { company = await GetRecruiterCompanyAsync(clients, userId, cancellationToken); }
    catch (HttpRequestException) { return CompanyServiceUnavailable(); }
    catch (TaskCanceledException) when (!cancellationToken.IsCancellationRequested) { return CompanyServiceUnavailable(); }
    catch (JsonException) { return CompanyServiceUnavailable(); }
    if (company is null) return RecruiterCompanyRequired();
    try
    {
        await using var connection = await OpenConnection(connectionString, cancellationToken);
        await using var update = new MySqlCommand("""
            UPDATE postulaciones p INNER JOIN vacantes v ON v.id=p.vacante_id
            SET p.estado=@status WHERE p.id=@applicationId AND p.vacante_id=@jobId AND v.empresa_id=@companyId
            """, connection);
        update.Parameters.AddWithValue("@status", databaseStatus);
        update.Parameters.AddWithValue("@applicationId", applicationId);
        update.Parameters.AddWithValue("@jobId", id);
        update.Parameters.AddWithValue("@companyId", company.Id);
        if (await update.ExecuteNonQueryAsync(cancellationToken) == 0)
        {
            await using var ownership = new MySqlCommand("SELECT empresa_id FROM vacantes WHERE id=@jobId", connection);
            ownership.Parameters.AddWithValue("@jobId", id);
            var owner = await ownership.ExecuteScalarAsync(cancellationToken);
            if (owner is null) return NotFound("No se encontró la vacante solicitada.");
            if (!string.Equals(Convert.ToString(owner), company.Id, StringComparison.Ordinal)) return Forbidden();
            return NotFound("No se encontró la postulación solicitada.");
        }
        return Results.Ok(new { id = applicationId, status = request.Status!.Trim().ToLowerInvariant() });
    }
    catch (MySqlException) { return DatabaseUnavailable(); }
    catch (InvalidOperationException) { return DatabaseUnavailable(); }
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
            new ApiError("validation_error", "La modalidad debe ser presencial, híbrido o remoto.", new Dictionary<string, string> { ["modality"] = "Valor no permitido." }),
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

static Dictionary<string, string> ValidateAlert(CreateJobAlertRequest request, string frequency)
{
    var errors = new Dictionary<string, string>();
    if (string.IsNullOrWhiteSpace(request.Query) && string.IsNullOrWhiteSpace(request.Location)) errors["query"] = "Indica una palabra clave o ubicación.";
    if (request.Query?.Trim().Length > 180) errors["query"] = "La búsqueda admite hasta 180 caracteres.";
    if (request.Location?.Trim().Length > 120) errors["location"] = "La ubicación admite hasta 120 caracteres.";
    if (request.Modality is not (null or "presencial" or "hibrido" or "remoto")) errors["modality"] = "Selecciona una modalidad válida.";
    if (frequency is not ("instant" or "daily" or "weekly")) errors["frequency"] = "Selecciona instant, daily o weekly.";
    return errors;
}

static async Task NotifyMatchingAlertSubscribersAsync(
    string? connectionString, IHttpClientFactory clients, IConfiguration configuration, string jobId,
    string title, string location, string modality, string[] skills, ILogger logger, CancellationToken cancellationToken)
{
    var alerts = new List<(string UserId, string? Query, string? Location, string? Modality)>();
    await using (var connection = await OpenConnection(connectionString, cancellationToken))
    await using (var command = new MySqlCommand("SELECT usuario_id, consulta, ubicacion, modalidad FROM alertas_empleo WHERE activa=TRUE", connection))
    await using (var reader = await command.ExecuteReaderAsync(cancellationToken))
    {
        while (await reader.ReadAsync(cancellationToken)) alerts.Add((reader.GetString("usuario_id"), NullableString(reader, "consulta"), NullableString(reader, "ubicacion"), NullableString(reader, "modalidad")));
    }

    var matchedUsers = alerts.Where(alert =>
        (string.IsNullOrWhiteSpace(alert.Query) || title.Contains(alert.Query, StringComparison.OrdinalIgnoreCase) || skills.Any(skill => skill.Contains(alert.Query, StringComparison.OrdinalIgnoreCase))) &&
        (string.IsNullOrWhiteSpace(alert.Location) || location.Contains(alert.Location, StringComparison.OrdinalIgnoreCase)) &&
        (string.IsNullOrWhiteSpace(alert.Modality) || string.Equals(alert.Modality, modality, StringComparison.OrdinalIgnoreCase)))
        .Select(alert => alert.UserId).Distinct(StringComparer.Ordinal).ToArray();
    if (matchedUsers.Length == 0) return;

    await using (var connection = await OpenConnection(connectionString, cancellationToken))
    {
        foreach (var userId in matchedUsers)
        {
            await using var insert = new MySqlCommand("INSERT INTO notificaciones (id, usuario_id, tipo, titulo, mensaje, enlace) VALUES (@id,@userId,'alert_match',@title,@message,@link)", connection);
            insert.Parameters.AddWithValue("@id", Guid.NewGuid().ToString());
            insert.Parameters.AddWithValue("@userId", userId);
            insert.Parameters.AddWithValue("@title", "Nueva vacante compatible");
            insert.Parameters.AddWithValue("@message", $"{title} · {location}");
            insert.Parameters.AddWithValue("@link", $"/empleos?q={Uri.EscapeDataString(title)}");
            await insert.ExecuteNonQueryAsync(cancellationToken);
        }
    }

    var smtpHost = configuration["Mail:SmtpHost"] ?? "mailpit";
    var smtpPort = int.TryParse(configuration["Mail:SmtpPort"], out var parsedPort) ? parsedPort : 1025;
    var from = configuration["Mail:From"] ?? "noreply@jobly.test";
    if (smtpPort != 1025 || smtpHost is not ("mailpit" or "localhost" or "127.0.0.1")) return;
    var identity = clients.CreateClient("IdentityInternal");
    foreach (var userId in matchedUsers)
    {
        try
        {
            using var request = new HttpRequestMessage(HttpMethod.Get, $"internal/identity/users/{Uri.EscapeDataString(userId)}/contact");
            request.Headers.TryAddWithoutValidation("X-User-Id", userId);
            using var response = await identity.SendAsync(request, cancellationToken);
            if (!response.IsSuccessStatusCode) continue;
            var contact = await response.Content.ReadFromJsonAsync<InternalContact>(cancellationToken: cancellationToken);
            if (contact is null || !contact.Email.EndsWith("@jobly.test", StringComparison.OrdinalIgnoreCase)) continue;
            using var message = new MailMessage(from, contact.Email)
            {
                Subject = "Nueva vacante compatible · Jobly (demo)",
                Body = $"Se publicó una vacante que coincide con una alerta sintética: {title} en {location}.\n\nConsulta las vacantes desde http://localhost:3000/empleos.\nEste mensaje de demostración se entrega únicamente a Mailpit.",
            };
            using var smtp = new SmtpClient(smtpHost, smtpPort);
            await smtp.SendMailAsync(message, cancellationToken);
        }
        catch (Exception exception) when (exception is HttpRequestException or SmtpException or System.Text.Json.JsonException or InvalidOperationException)
        {
            logger.LogWarning(exception, "Could not send local demo email for a matching alert.");
        }
    }
}

static string? TrustedUserId(HttpContext context)
{
    var id = context.Request.Headers["X-User-Id"].FirstOrDefault()?.Trim();
    return string.IsNullOrWhiteSpace(id) || id.Length > 36 ? null : id;
}

static async Task<RecruiterCompany?> GetRecruiterCompanyAsync(
    IHttpClientFactory clients,
    string userId,
    CancellationToken cancellationToken)
{
    var client = clients.CreateClient("Companies");
    using var request = new HttpRequestMessage(HttpMethod.Get, $"api/companies/by-recruiter/{Uri.EscapeDataString(userId)}");
    request.Headers.TryAddWithoutValidation("X-User-Id", userId);
    using var response = await client.SendAsync(request, cancellationToken);
    if (response.StatusCode == System.Net.HttpStatusCode.NotFound) return null;
    response.EnsureSuccessStatusCode();
    return await response.Content.ReadFromJsonAsync<RecruiterCompany>(cancellationToken: cancellationToken);
}

static Dictionary<string, string> ValidateCreateJob(CreateJobRequest request)
{
    var errors = new Dictionary<string, string>();
    if (string.IsNullOrWhiteSpace(request.Title) || request.Title.Trim().Length > 180)
        errors["title"] = "Escribe un título de hasta 180 caracteres.";
    if (string.IsNullOrWhiteSpace(request.Location) || request.Location.Trim().Length > 120)
        errors["location"] = "Escribe una ubicación de hasta 120 caracteres.";
    if (request.Modality is not ("presencial" or "hibrido" or "remoto"))
        errors["modality"] = "Selecciona presencial, híbrido o remoto.";
    if (request.SalaryMin is <= 0 || request.SalaryMax is <= 0 ||
        (request.SalaryMin is not null && request.SalaryMax is not null && request.SalaryMin > request.SalaryMax))
        errors["salaryMin"] = "Los salarios deben ser mayores que cero y el mínimo no puede superar al máximo.";
    ValidateJobList(request.Skills, "skills", 30, 60, errors);
    ValidateJobList(request.LookingFor, "lookingFor", 20, 240, errors);
    ValidateJobList(request.Responsibilities, "responsibilities", 20, 500, errors);
    return errors;
}

static void ValidateJobList(string[]? values, string field, int maxCount, int maxLength, IDictionary<string, string> errors)
{
    if (values is null || values.Length == 0 || values.Length > maxCount ||
        values.Any(value => string.IsNullOrWhiteSpace(value) || value.Trim().Length > maxLength))
        errors[field] = $"Agrega entre 1 y {maxCount} elementos de hasta {maxLength} caracteres.";
}

static string[] CleanList(string[]? values) => values?.Select(value => value.Trim()).Where(value => value.Length > 0).Distinct(StringComparer.OrdinalIgnoreCase).ToArray() ?? [];

static string? ToDatabaseJobStatus(string? status) => status?.Trim().ToLowerInvariant() switch
{
    "open" => "abierta",
    "paused" => "pausada",
    "closed" => "cerrada",
    _ => null,
};

static string? ToDatabaseApplicationStatus(string? status) => status?.Trim().ToLowerInvariant() switch
{
    "submitted" => "enviada",
    "reviewing" => "en_revision",
    "interview" => "entrevista",
    "rejected" => "rechazada",
    "hired" => "contratada",
    _ => null,
};

static IResult RecruiterCompanyRequired() => Results.Json(
    new ApiError("company_required", "Registra una empresa en Para empresas antes de gestionar vacantes."),
    statusCode: StatusCodes.Status403Forbidden);

static IResult Forbidden() => Results.Json(
    new ApiError("forbidden", "No tienes permiso para gestionar este recurso."),
    statusCode: StatusCodes.Status403Forbidden);

static async Task<SessionLookup> FindCurrentUserAsync(
    HttpContext httpContext,
    IdentitySessionClient identity,
    CancellationToken cancellationToken)
{
    if (!httpContext.Request.Cookies.TryGetValue("jobly_session", out var sessionToken))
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
    new ApiError("unauthenticated", "Inicia sesión para guardar vacantes."),
    statusCode: StatusCodes.Status401Unauthorized);

static IResult IdentityUnavailable() => Results.Json(
    new ApiError("identity_unavailable", "No se pudo validar la sesión en este momento."),
    statusCode: StatusCodes.Status503ServiceUnavailable);

static IResult ValidationFailure(Dictionary<string, string> errors) => Results.Json(
    new ApiError("validation_error", "Revisa los datos de la postulación.", errors),
    statusCode: StatusCodes.Status400BadRequest);

static Dictionary<string, string> ValidateApplicationRequest(ApplicationRequest request)
{
    var errors = new Dictionary<string, string>();
    var phone = request.Phone?.Trim();
    var digitCount = phone?.Count(char.IsAsciiDigit) ?? 0;
    var phoneCharactersAreValid = phone is null || phone.All(character =>
        char.IsAsciiDigit(character) || "+() -.".Contains(character));
    if (!string.IsNullOrWhiteSpace(phone) && (phone.Length > 32 || digitCount is < 10 or > 15 || !phoneCharactersAreValid))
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
        reader.GetString("estado") switch
        {
            "cerrada" => "closed",
            "pausada" => "paused",
            _ => "open",
        });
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
internal sealed record SessionLookup(IdentityAccount? Account, bool Unavailable);
internal sealed record ApplicationRequest(string? Phone, string? CoverLetter, bool AttachProfileCv = false);
internal sealed record ApplicationRow(string Id, string Status, string CreatedAt, string ContactEmail, bool HasCvSnapshot, JobRow Job);
internal sealed record JobApplicationDto(string Id, string JobId, string Status, string CreatedAt, string ContactEmail, bool HasCvSnapshot, JobDto Job);
internal sealed record CreateJobRequest(string? Title, string? Location, string? Modality, int? SalaryMin, int? SalaryMax, string[]? Skills, string[]? LookingFor, string[]? Responsibilities);
internal sealed record JobStatusRequest(string? Status);
internal sealed record ApplicationStatusRequest(string? Status);
internal sealed record InternalContact(string Email);
internal sealed record CreateJobAlertRequest(string? Query, string? Location, string? Modality, string? Frequency);
internal sealed record JobAlertDto(string Id, string? Query, string? Location, string? Modality, string Frequency, bool Active, string CreatedAt);
internal sealed record JobNotificationDto(string Id, string Type, string Title, string Message, string? Link, bool Read, string CreatedAt);
internal sealed record RecruiterCompany(string Id, string Slug, string Name, string? LogoUrl, decimal Rating, string Industry, string Hq, string Size);
internal sealed record ManagedJobDto(JobDto Job, int ApplicationsCount);
internal sealed record ManagedApplicationDto(string Id, string Status, string AppliedAt, string ContactEmail, string? ContactPhone, string? CoverLetter, JsonElement? CvSnapshot);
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
