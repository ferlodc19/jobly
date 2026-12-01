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

api.MapGet("/companies/{companyId}/interviews", async (
    string companyId,
    CompanyDirectoryClient companies,
    CancellationToken cancellationToken) =>
{
    if (string.IsNullOrWhiteSpace(companyId) || companyId.Length > 36) return NotFound("No encontramos esa empresa.");
    try
    {
        var company = (await companies.GetSummariesAsync([companyId], cancellationToken)).SingleOrDefault();
        if (company is null) return NotFound("No encontramos esa empresa.");
        var rows = new List<InterviewRow>();
        await using var connection = await OpenConnection(connectionString, cancellationToken);
        await using var command = new MySqlCommand("""
            SELECT id, puesto, ubicacion, fecha_entrevista, resultado, experiencia, dificultad, origen, relato, preguntas
            FROM entrevistas WHERE empresa_id=@companyId AND moderation_status='approved'
            ORDER BY fecha_entrevista DESC, id DESC
            """, connection);
        command.Parameters.AddWithValue("@companyId", companyId);
        await using var reader = await command.ExecuteReaderAsync(cancellationToken);
        while (await reader.ReadAsync(cancellationToken))
        {
            var questionJson = reader.GetString("preguntas");
            var questions = ReadInterviewQuestions(questionJson);
            rows.Add(new InterviewRow(
                reader.GetString("id"), reader.GetString("puesto"), reader.GetString("ubicacion"),
                reader.GetDateTime("fecha_entrevista").ToString("yyyy-MM-dd"),
                reader.GetString("resultado") switch { "aceptada" => "accepted", "rechazada" => "declined", _ => "no_offer" },
                reader.GetString("experiencia") switch { "positiva" => "positive", "negativa" => "negative", _ => "neutral" },
                reader.GetString("dificultad") switch { "facil" => "easy", "dificil" => "hard", _ => "medium" },
                reader.GetString("origen"), reader.GetString("relato"), questions));
        }
        var total = rows.Count;
        var summary = new InterviewSummary(total,
            Percent(rows.Count(item => item.Experience == "positive"), total),
            Percent(rows.Count(item => item.Experience == "neutral"), total),
            Percent(rows.Count(item => item.Experience == "negative"), total),
            Percent(rows.Count(item => item.Outcome == "accepted"), total),
            Percent(rows.Count(item => item.Outcome == "declined"), total),
            Percent(rows.Count(item => item.Outcome == "no_offer"), total),
            total == 0 ? 0 : Math.Round(rows.Average(item => item.Difficulty switch { "easy" => 1d, "hard" => 3d, _ => 2d }), 1));
        return Results.Ok(new InterviewSearchResult(rows, summary));
    }
    catch (HttpRequestException) { return CompanyUnavailable(); }
    catch (TaskCanceledException) when (!cancellationToken.IsCancellationRequested) { return CompanyUnavailable(); }
    catch (MySqlException) { return DatabaseUnavailable(); }
    catch (InvalidOperationException) { return DatabaseUnavailable(); }
    catch (JsonException) { return DatabaseUnavailable(); }
});

api.MapPost("/companies/{companyId}/interviews", async (
    string companyId,
    CreateInterviewRequest request,
    HttpContext context,
    CompanyDirectoryClient companies,
    CancellationToken cancellationToken) =>
{
    var userId = TrustedUserId(context);
    if (userId is null) return Results.Json(new ApiError("unauthenticated", "Inicia sesión para compartir tu experiencia."), statusCode: StatusCodes.Status401Unauthorized);
    var errors = ValidateInterview(request);
    if (string.IsNullOrWhiteSpace(companyId) || companyId.Length > 36) errors["companyId"] = "La empresa no es válida.";
    if (errors.Count > 0) return ValidationFailure(errors);
    try
    {
        var company = (await companies.GetSummariesAsync([companyId], cancellationToken)).SingleOrDefault();
        if (company is null) return NotFound("No encontramos esa empresa.");
        var id = Guid.NewGuid().ToString();
        await using var connection = await OpenConnection(connectionString, cancellationToken);
        await using var command = new MySqlCommand("""
            INSERT INTO entrevistas (id, empresa_id, autor_id, puesto, categoria, ubicacion, fecha_entrevista,
                resultado, experiencia, dificultad, origen, relato, preguntas, moderation_status)
            VALUES (@id,@companyId,@userId,@jobTitle,'General',@location,@interviewDate,@outcome,@experience,
                @difficulty,@source,@description,@questions,'pending')
            """, connection);
        command.Parameters.AddWithValue("@id", id);
        command.Parameters.AddWithValue("@companyId", companyId);
        command.Parameters.AddWithValue("@userId", userId);
        command.Parameters.AddWithValue("@jobTitle", request.JobTitle!.Trim());
        command.Parameters.AddWithValue("@location", request.Location!.Trim());
        command.Parameters.AddWithValue("@interviewDate", DateOnly.Parse(request.Date!));
        command.Parameters.AddWithValue("@outcome", request.Outcome switch { "accepted" => "aceptada", "declined" => "rechazada", _ => "sin_oferta" });
        command.Parameters.AddWithValue("@experience", request.Experience switch { "positive" => "positiva", "negative" => "negativa", _ => "neutral" });
        command.Parameters.AddWithValue("@difficulty", request.Difficulty switch { "easy" => "facil", "hard" => "dificil", _ => "media" });
        command.Parameters.AddWithValue("@source", request.Source switch { "referral" => "recomendacion", "recruiter" => "reclutador", _ => "en_linea" });
        command.Parameters.AddWithValue("@description", request.Description!.Trim());
        command.Parameters.AddWithValue("@questions", JsonSerializer.Serialize(request.Questions));
        await command.ExecuteNonQueryAsync(cancellationToken);
        return Results.Created($"/api/reviews/companies/{companyId}/interviews", new { id, status = "pending", message = "La experiencia se envió a moderación." });
    }
    catch (HttpRequestException) { return CompanyUnavailable(); }
    catch (TaskCanceledException) when (!cancellationToken.IsCancellationRequested) { return CompanyUnavailable(); }
    catch (MySqlException) { return DatabaseUnavailable(); }
    catch (InvalidOperationException) { return DatabaseUnavailable(); }
});

api.MapGet("/pending/interviews", async (HttpContext context, IdentitySessionClient identity, CancellationToken cancellationToken) =>
{
    var userId = TrustedUserId(context);
    if (userId is null) return Results.Json(new ApiError("unauthenticated", "Inicia sesión para continuar."), statusCode: StatusCodes.Status401Unauthorized);
    try
    {
        var role = await identity.GetRoleAsync(userId, cancellationToken);
        if (role is not ("moderator" or "admin")) return Forbidden();
        var rows = new List<InterviewRow>();
        await using var connection = await OpenConnection(connectionString, cancellationToken);
        await using var command = new MySqlCommand("SELECT id, puesto, ubicacion, fecha_entrevista, resultado, experiencia, dificultad, origen, relato, preguntas FROM entrevistas WHERE moderation_status='pending' ORDER BY id", connection);
        await using var reader = await command.ExecuteReaderAsync(cancellationToken);
        while (await reader.ReadAsync(cancellationToken))
        {
            var questions = ReadInterviewQuestions(reader.GetString("preguntas"));
            rows.Add(new InterviewRow(reader.GetString("id"), reader.GetString("puesto"), reader.GetString("ubicacion"), reader.GetDateTime("fecha_entrevista").ToString("yyyy-MM-dd"),
                reader.GetString("resultado") switch { "aceptada" => "accepted", "rechazada" => "declined", _ => "no_offer" },
                reader.GetString("experiencia") switch { "positiva" => "positive", "negativa" => "negative", _ => "neutral" },
                reader.GetString("dificultad") switch { "facil" => "easy", "dificil" => "hard", _ => "medium" }, reader.GetString("origen"), reader.GetString("relato"), questions));
        }
        return Results.Ok(rows);
    }
    catch (HttpRequestException) { return IdentityUnavailable(); }
    catch (TaskCanceledException) when (!cancellationToken.IsCancellationRequested) { return IdentityUnavailable(); }
    catch (MySqlException) { return DatabaseUnavailable(); }
    catch (InvalidOperationException) { return DatabaseUnavailable(); }
});

api.MapPatch("/interviews/{id}/moderation", async (string id, ReviewModerationRequest request, HttpContext context, IdentitySessionClient identity, CancellationToken cancellationToken) =>
{
    var userId = TrustedUserId(context);
    if (userId is null) return Results.Json(new ApiError("unauthenticated", "Inicia sesión para continuar."), statusCode: StatusCodes.Status401Unauthorized);
    if (request.Status is not ("approved" or "rejected")) return ValidationFailure(new Dictionary<string, string> { ["status"] = "Selecciona approved o rejected." });
    try
    {
        var role = await identity.GetRoleAsync(userId, cancellationToken);
        if (role is not ("moderator" or "admin")) return Forbidden();
        await using var connection = await OpenConnection(connectionString, cancellationToken);
        await using var command = new MySqlCommand("UPDATE entrevistas SET moderation_status=@status WHERE id=@id AND moderation_status='pending'", connection);
        command.Parameters.AddWithValue("@status", request.Status);
        command.Parameters.AddWithValue("@id", id);
        if (await command.ExecuteNonQueryAsync(cancellationToken) == 0)
        {
            await using var exists = new MySqlCommand("SELECT moderation_status FROM entrevistas WHERE id=@id", connection);
            exists.Parameters.AddWithValue("@id", id);
            var current = await exists.ExecuteScalarAsync(cancellationToken);
            if (current is null) return NotFound("No encontramos esa experiencia.");
            if (!string.Equals(Convert.ToString(current), request.Status, StringComparison.Ordinal)) return Results.Json(new ApiError("already_moderated", "La experiencia ya fue moderada."), statusCode: StatusCodes.Status409Conflict);
        }
        return Results.Ok(new { id, status = request.Status });
    }
    catch (HttpRequestException) { return IdentityUnavailable(); }
    catch (TaskCanceledException) when (!cancellationToken.IsCancellationRequested) { return IdentityUnavailable(); }
    catch (MySqlException) { return DatabaseUnavailable(); }
    catch (InvalidOperationException) { return DatabaseUnavailable(); }
});

api.MapGet("/", async (
    string? companyId,
    int? page,
    int? pageSize,
    HttpContext httpContext,
    IdentitySessionClient identity,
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
        var userId = await FindOptionalUserIdAsync(httpContext, identity, cancellationToken);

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
                       fecha_publicacion, estado_moderacion,
                       EXISTS(SELECT 1 FROM votos_utiles_resenas vur WHERE vur.resena_id=resenas.id AND vur.usuario_id=@userId) AS user_voted
                FROM resenas
                WHERE empresa_id = @companyId AND estado_moderacion = 'aprobada'
                ORDER BY fecha_publicacion DESC, id DESC
                LIMIT @pageSize OFFSET @offset
                """, connection);
            command.Parameters.AddWithValue("@companyId", normalizedCompanyId);
            command.Parameters.AddWithValue("@userId", (object?)userId ?? string.Empty);
            command.Parameters.Add("@pageSize", MySqlDbType.Int32).Value = pagination.PageSize;
            command.Parameters.Add("@offset", MySqlDbType.Int32).Value = pagination.Offset;
            await using var reader = await command.ExecuteReaderAsync(cancellationToken);
            while (await reader.ReadAsync(cancellationToken)) rows.Add(ReadReview(reader, includeUserVoted: true));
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

api.MapPost("/{id}/helpful", async (string id, HttpContext context, CancellationToken cancellationToken) =>
{
    var userId = TrustedUserId(context);
    if (userId is null) return Unauthenticated();
    try
    {
        await using var connection = await OpenConnection(connectionString, cancellationToken);
        await using var transaction = await connection.BeginTransactionAsync(cancellationToken);
        await using var lockReview = new MySqlCommand("SELECT votos_util FROM resenas WHERE id=@id AND estado_moderacion='aprobada' FOR UPDATE", connection, transaction);
        lockReview.Parameters.AddWithValue("@id", id);
        var initialCount = await lockReview.ExecuteScalarAsync(cancellationToken);
        if (initialCount is null or DBNull) { await transaction.RollbackAsync(cancellationToken); return NotFound("No encontramos esa reseña aprobada."); }
        await using var findVote = new MySqlCommand("SELECT EXISTS(SELECT 1 FROM votos_utiles_resenas WHERE resena_id=@reviewId AND usuario_id=@userId)", connection, transaction);
        findVote.Parameters.AddWithValue("@reviewId", id);
        findVote.Parameters.AddWithValue("@userId", userId);
        var userVoted = Convert.ToInt32(await findVote.ExecuteScalarAsync(cancellationToken)) == 1;
        await using (var toggle = new MySqlCommand(userVoted
            ? "DELETE FROM votos_utiles_resenas WHERE resena_id=@reviewId AND usuario_id=@userId"
            : "INSERT INTO votos_utiles_resenas (resena_id, usuario_id) VALUES (@reviewId,@userId)", connection, transaction))
        {
            toggle.Parameters.AddWithValue("@reviewId", id);
            toggle.Parameters.AddWithValue("@userId", userId);
            await toggle.ExecuteNonQueryAsync(cancellationToken);
        }
        var nextCount = Math.Max(0, Convert.ToInt32(initialCount) + (userVoted ? -1 : 1));
        await using var updateCount = new MySqlCommand("UPDATE resenas SET votos_util=@count WHERE id=@id", connection, transaction);
        updateCount.Parameters.AddWithValue("@count", nextCount);
        updateCount.Parameters.AddWithValue("@id", id);
        await updateCount.ExecuteNonQueryAsync(cancellationToken);
        await transaction.CommitAsync(cancellationToken);
        return Results.Ok(new { helpfulCount = nextCount, userVoted = !userVoted });
    }
    catch (MySqlException) { return DatabaseUnavailable(); }
    catch (InvalidOperationException) { return DatabaseUnavailable(); }
});

api.MapGet("/pending", async (HttpContext context, IdentitySessionClient identity, CompanyDirectoryClient companies, CancellationToken cancellationToken) =>
{
    var userId = TrustedUserId(context);
    if (userId is null) return Unauthenticated();
    string? role;
    try { role = await identity.GetRoleAsync(userId, cancellationToken); }
    catch (HttpRequestException) { return IdentityUnavailable(); }
    catch (TaskCanceledException) when (!cancellationToken.IsCancellationRequested) { return IdentityUnavailable(); }
    catch (JsonException) { return IdentityUnavailable(); }
    if (role is not ("moderator" or "admin")) return Forbidden();
    try
    {
        var rows = new List<ReviewRow>();
        await using (var connection = await OpenConnection(connectionString, cancellationToken))
        await using (var command = new MySqlCommand("""
            SELECT id, empresa_id, calificacion, titulo, pros, contras, puesto, ubicacion,
                   situacion_laboral, recomienda, aprueba_director, perspectiva, votos_util,
                   fecha_publicacion, estado_moderacion
            FROM resenas WHERE estado_moderacion='pendiente' ORDER BY fecha_publicacion ASC, id ASC
            """, connection))
        {
            await using var reader = await command.ExecuteReaderAsync(cancellationToken);
            while (await reader.ReadAsync(cancellationToken)) rows.Add(ReadReview(reader));
        }
        var summaries = await companies.GetSummariesAsync(rows.Select(row => row.CompanyId), cancellationToken);
        var byId = summaries.ToDictionary(company => company.Id, StringComparer.Ordinal);
        return Results.Ok(rows.Select(row => ToReviewDto(row, byId.GetValueOrDefault(row.CompanyId))).ToArray());
    }
    catch (MySqlException) { return DatabaseUnavailable(); }
    catch (InvalidOperationException) { return DatabaseUnavailable(); }
    catch (HttpRequestException) { return CompanyUnavailable(); }
    catch (TaskCanceledException) when (!cancellationToken.IsCancellationRequested) { return CompanyUnavailable(); }
    catch (JsonException) { return CompanyUnavailable(); }
});

api.MapPatch("/{id}/moderation", async (string id, ReviewModerationRequest request, HttpContext context, IdentitySessionClient identity, CompanyDirectoryClient companies, CancellationToken cancellationToken) =>
{
    var userId = TrustedUserId(context);
    if (userId is null) return Unauthenticated();
    if (request.Status is not ("approved" or "rejected"))
        return ValidationFailure(new Dictionary<string, string> { ["status"] = "Selecciona approved o rejected." });
    string? role;
    try { role = await identity.GetRoleAsync(userId, cancellationToken); }
    catch (HttpRequestException) { return IdentityUnavailable(); }
    catch (TaskCanceledException) when (!cancellationToken.IsCancellationRequested) { return IdentityUnavailable(); }
    catch (JsonException) { return IdentityUnavailable(); }
    if (role is not ("moderator" or "admin")) return Forbidden();
    var dbStatus = request.Status == "approved" ? "aprobada" : "rechazada";
    string? companyId;
    try
    {
        await using var connection = await OpenConnection(connectionString, cancellationToken);
        await using var transaction = await connection.BeginTransactionAsync(cancellationToken);
        await using (var find = new MySqlCommand("SELECT empresa_id, estado_moderacion FROM resenas WHERE id=@id FOR UPDATE", connection, transaction))
        {
            find.Parameters.AddWithValue("@id", id);
            await using var reader = await find.ExecuteReaderAsync(cancellationToken);
            if (!await reader.ReadAsync(cancellationToken)) { await transaction.RollbackAsync(cancellationToken); return NotFound("No encontramos esa reseña."); }
            companyId = reader.GetString("empresa_id");
            var currentStatus = reader.GetString("estado_moderacion");
            if (currentStatus != "pendiente" && currentStatus != dbStatus)
            { await transaction.RollbackAsync(cancellationToken); return Results.Json(new ApiError("already_moderated", "La reseña ya fue moderada."), statusCode: StatusCodes.Status409Conflict); }
        }
        await using var update = new MySqlCommand("UPDATE resenas SET estado_moderacion=@status WHERE id=@id AND estado_moderacion='pendiente'", connection, transaction);
        update.Parameters.AddWithValue("@status", dbStatus);
        update.Parameters.AddWithValue("@id", id);
        await update.ExecuteNonQueryAsync(cancellationToken);
        await transaction.CommitAsync(cancellationToken);

        if (request.Status == "approved")
        {
            decimal rating;
            int recommendPct;
            int ceoPct;
            int count;
            await using (var metricsConnection = await OpenConnection(connectionString, cancellationToken))
            await using (var metrics = new MySqlCommand("""
                SELECT COUNT(*) AS review_count, COALESCE(AVG(calificacion),0) AS rating,
                       COALESCE(ROUND(100*AVG(recomienda),0),0) AS recommend_pct,
                       COALESCE(ROUND(100*AVG(aprueba_director),0),0) AS ceo_pct
                FROM resenas WHERE empresa_id=@companyId AND estado_moderacion='aprobada'
                """, metricsConnection))
            {
                metrics.Parameters.AddWithValue("@companyId", companyId);
                await using var reader = await metrics.ExecuteReaderAsync(cancellationToken);
                await reader.ReadAsync(cancellationToken);
                count = Convert.ToInt32(reader.GetValue(reader.GetOrdinal("review_count")));
                rating = Math.Round(Convert.ToDecimal(reader.GetValue(reader.GetOrdinal("rating"))), 1, MidpointRounding.AwayFromZero);
                recommendPct = Convert.ToInt32(reader.GetValue(reader.GetOrdinal("recommend_pct")));
                ceoPct = Convert.ToInt32(reader.GetValue(reader.GetOrdinal("ceo_pct")));
            }
            await companies.UpdateMetricsAsync(companyId!, rating, recommendPct, ceoPct, count, userId, cancellationToken);
        }
        return Results.Ok(new { id, status = request.Status });
    }
    catch (MySqlException) { return DatabaseUnavailable(); }
    catch (InvalidOperationException) { return DatabaseUnavailable(); }
    catch (HttpRequestException) { return CompanyUnavailable(); }
    catch (TaskCanceledException) when (!cancellationToken.IsCancellationRequested) { return CompanyUnavailable(); }
    catch (JsonException) { return CompanyUnavailable(); }
});

app.Run();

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

static async Task<string?> FindOptionalUserIdAsync(HttpContext context, IdentitySessionClient identity, CancellationToken cancellationToken)
{
    if (!context.Request.Cookies.TryGetValue("jobly_session", out var token)) return null;
    try { return (await identity.GetAccountAsync(token, cancellationToken))?.Id; }
    catch (HttpRequestException) { return null; }
    catch (JsonException) { return null; }
    catch (TaskCanceledException) when (!cancellationToken.IsCancellationRequested) { return null; }
}

static string? TrustedUserId(HttpContext context)
{
    var userId = context.Request.Headers["X-User-Id"].FirstOrDefault()?.Trim();
    return string.IsNullOrWhiteSpace(userId) || userId.Length > 36 ? null : userId;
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

static List<InterviewQuestion> ReadInterviewQuestions(string json)
{
    using var document = JsonDocument.Parse(json);
    if (document.RootElement.ValueKind != JsonValueKind.Array) return [];
    return document.RootElement.EnumerateArray().Select(item => new InterviewQuestion(
        ReadJsonString(item, "question", "Question", "pregunta") ?? string.Empty,
        ReadJsonString(item, "suggestedAnswer", "SuggestedAnswer", "respuestaSugerida"))).ToList();
}

static string? ReadJsonString(JsonElement item, params string[] names)
{
    foreach (var name in names)
        if (item.TryGetProperty(name, out var value) && value.ValueKind == JsonValueKind.String)
            return value.GetString();
    return null;
}

static Dictionary<string, string> ValidateInterview(CreateInterviewRequest request)
{
    var errors = new Dictionary<string, string>();
    if (string.IsNullOrWhiteSpace(request.JobTitle) || request.JobTitle.Trim().Length > 150) errors["jobTitle"] = "Escribe un puesto de hasta 150 caracteres.";
    if (string.IsNullOrWhiteSpace(request.Location) || request.Location.Trim().Length > 120) errors["location"] = "Escribe una ubicación general de hasta 120 caracteres.";
    if (!DateOnly.TryParse(request.Date, out var interviewDate) || interviewDate > DateOnly.FromDateTime(DateTime.UtcNow.AddHours(-6)))
        errors["date"] = "Selecciona una fecha válida que no sea futura.";
    if (request.Outcome is not ("accepted" or "declined" or "no_offer")) errors["outcome"] = "Selecciona un resultado válido.";
    if (request.Experience is not ("positive" or "neutral" or "negative")) errors["experience"] = "Selecciona una experiencia válida.";
    if (request.Difficulty is not ("easy" or "medium" or "hard")) errors["difficulty"] = "Selecciona una dificultad válida.";
    if (request.Source is not ("online" or "referral" or "recruiter")) errors["source"] = "Selecciona un origen válido.";
    if (string.IsNullOrWhiteSpace(request.Description) || request.Description.Trim().Length is < 20 or > 5000) errors["description"] = "Describe el proceso con entre 20 y 5000 caracteres.";
    if (request.Questions is null || request.Questions.Count is < 1 or > 20 || request.Questions.Any(question => string.IsNullOrWhiteSpace(question.Question) || question.Question.Trim().Length > 500 || (question.SuggestedAnswer?.Length ?? 0) > 1500))
        errors["questions"] = "Agrega de 1 a 20 preguntas válidas; cada una admite una sugerencia opcional.";
    return errors;
}

static int Percent(int count, int total) => total == 0 ? 0 : (int)Math.Round(count * 100d / total, MidpointRounding.AwayFromZero);

static ReviewRow ReadReview(MySqlDataReader reader, bool includeUserVoted = false) => new(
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
    reader.GetString("estado_moderacion"),
    includeUserVoted && reader.GetBoolean("user_voted"));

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
    row.ModerationStatus switch { "aprobada" => "approved", "rechazada" => "rejected", _ => "pending" },
    row.UserVoted);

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
static IResult Forbidden() => Results.Json(
    new ApiError("forbidden", "Tu cuenta no tiene permisos de moderación."),
    statusCode: StatusCodes.Status403Forbidden);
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
internal sealed record CreateInterviewRequest(string? JobTitle, string? Location, string? Date, string? Outcome, string? Experience, string? Difficulty, string? Source, string? Description, List<InterviewQuestion>? Questions);
internal sealed record InterviewQuestion(string Question, string? SuggestedAnswer);
internal sealed record InterviewRow(string Id, string JobTitle, string Location, string Date, string Outcome, string Experience, string Difficulty, string Source, string Description, IReadOnlyList<InterviewQuestion> Questions);
internal sealed record InterviewSummary(int Count, int PositivePct, int NeutralPct, int NegativePct, int AcceptedPct, int DeclinedPct, int NoOfferPct, double AverageDifficulty);
internal sealed record InterviewSearchResult(IReadOnlyList<InterviewRow> Items, InterviewSummary Summary);
internal sealed record ReviewModerationRequest(string? Status);
internal sealed record ReviewRow(
    string Id, string CompanyId, int Rating, string Title, string Pros, string Cons,
    string JobTitle, string Location, string EmploymentStatus, bool Recommends,
    bool ApprovesCeo, string Outlook, int HelpfulCount, DateTime CreatedAt, string ModerationStatus, bool UserVoted = false);
internal sealed record ReviewDto(
    string Id, string CompanyId, string CompanyName, string CompanySlug, int Rating,
    string Title, string Pros, string Cons, string JobTitle, string Location,
    string EmploymentStatus, bool Recommends, bool ApprovesCeo, string Outlook,
    int HelpfulCount, string CreatedAt, string ModerationStatus, bool UserVoted);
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
