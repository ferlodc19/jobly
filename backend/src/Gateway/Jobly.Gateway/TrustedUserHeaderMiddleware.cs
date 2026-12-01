using System.Net;
using System.Net.Http.Json;

namespace Jobly.Gateway;

public sealed class TrustedUserHeaderMiddleware(RequestDelegate next, IHttpClientFactory clients)
{
    private const string SessionCookie = "jobly_session";

    public async Task InvokeAsync(HttpContext context)
    {
        context.Request.Headers.Remove("X-User-Id");
        if ((context.Request.Path.Value ?? string.Empty).StartsWith("/api/companies/by-recruiter/", StringComparison.OrdinalIgnoreCase))
        {
            await NotFound(context);
            return;
        }

        if (!RequiresAccount(context.Request.Method, context.Request.Path))
        {
            await next(context);
            return;
        }

        if (!context.Request.Cookies.TryGetValue(SessionCookie, out var token) || string.IsNullOrWhiteSpace(token))
        {
            await Unauthorized(context);
            return;
        }

        try
        {
            using var request = new HttpRequestMessage(HttpMethod.Get, "api/identity/me");
            request.Headers.TryAddWithoutValidation("Cookie", $"{SessionCookie}={token}");
            using var response = await clients.CreateClient("IdentitySession").SendAsync(request, context.RequestAborted);
            if (response.StatusCode == HttpStatusCode.Unauthorized)
            {
                await Unauthorized(context);
                return;
            }
            if (!response.IsSuccessStatusCode)
            {
                await Unavailable(context);
                return;
            }

            var account = await response.Content.ReadFromJsonAsync<GatewayAccount>(cancellationToken: context.RequestAborted);
            if (account is null || string.IsNullOrWhiteSpace(account.Id))
            {
                await Unauthorized(context);
                return;
            }

            context.Request.Headers["X-User-Id"] = account.Id;
            await next(context);
        }
        catch (HttpRequestException)
        {
            await Unavailable(context);
        }
        catch (TaskCanceledException) when (!context.RequestAborted.IsCancellationRequested)
        {
            await Unavailable(context);
        }
        catch (System.Text.Json.JsonException)
        {
            await Unavailable(context);
        }
    }

    private static bool RequiresAccount(string method, PathString path)
    {
        var route = (path.Value ?? string.Empty).TrimEnd('/');
        if (route.Length == 0) route = "/";

        if (route.Equals("/api/identity/cv", StringComparison.OrdinalIgnoreCase))
            return HttpMethods.IsGet(method) || HttpMethods.IsPut(method);
        if (route.Equals("/api/identity/profile", StringComparison.OrdinalIgnoreCase))
            return HttpMethods.IsPut(method);
        if (route.Equals("/api/identity/role", StringComparison.OrdinalIgnoreCase)) return true;
        if (route.Equals("/api/salaries", StringComparison.OrdinalIgnoreCase) && HttpMethods.IsPost(method)) return true;
        if (route.Equals("/api/salaries/pending", StringComparison.OrdinalIgnoreCase) && HttpMethods.IsGet(method)) return true;
        if (route.StartsWith("/api/salaries/", StringComparison.OrdinalIgnoreCase)
            && route.EndsWith("/moderation", StringComparison.OrdinalIgnoreCase) && HttpMethods.IsPatch(method)) return true;
        if (route.Equals("/api/companies/me", StringComparison.OrdinalIgnoreCase)) return true;
        if (route.Equals("/api/companies", StringComparison.OrdinalIgnoreCase) && HttpMethods.IsPost(method)) return true;
        if (route.Equals("/api/jobs/saved", StringComparison.OrdinalIgnoreCase) || route.Equals("/api/jobs/applications", StringComparison.OrdinalIgnoreCase)) return true;
        if (route.Equals("/api/jobs/manage", StringComparison.OrdinalIgnoreCase)) return true;
        if (route.StartsWith("/api/jobs/", StringComparison.OrdinalIgnoreCase))
        {
            var jobParts = route.Split('/', StringSplitOptions.RemoveEmptyEntries);
            if (jobParts.Length == 4 && jobParts[3].Equals("saved", StringComparison.OrdinalIgnoreCase)
                && (HttpMethods.IsPut(method) || HttpMethods.IsDelete(method))) return true;
        }
        if (route.Equals("/api/jobs/alerts", StringComparison.OrdinalIgnoreCase)) return HttpMethods.IsGet(method) || HttpMethods.IsPost(method);
        if (route.StartsWith("/api/jobs/alerts/", StringComparison.OrdinalIgnoreCase) && HttpMethods.IsDelete(method)) return true;
        if (route.Equals("/api/jobs/notifications", StringComparison.OrdinalIgnoreCase) && HttpMethods.IsGet(method)) return true;
        if (route.Equals("/api/jobs/notifications/read-all", StringComparison.OrdinalIgnoreCase) && HttpMethods.IsPatch(method)) return true;
        if (route.Equals("/api/jobs", StringComparison.OrdinalIgnoreCase) && HttpMethods.IsPost(method)) return true;
        if (route.Equals("/api/reviews/pending", StringComparison.OrdinalIgnoreCase) && HttpMethods.IsGet(method)) return true;
        if (route.Equals("/api/reviews/pending/interviews", StringComparison.OrdinalIgnoreCase) && HttpMethods.IsGet(method)) return true;
        if (route.Equals("/api/reviews/mine", StringComparison.OrdinalIgnoreCase) && HttpMethods.IsGet(method)) return true;
        if (route.Equals("/api/reviews", StringComparison.OrdinalIgnoreCase) && HttpMethods.IsPost(method)) return true;
        if (route.StartsWith("/api/reviews/companies/", StringComparison.OrdinalIgnoreCase)
            && route.EndsWith("/interviews", StringComparison.OrdinalIgnoreCase) && HttpMethods.IsPost(method)) return true;
        if (route.StartsWith("/api/reviews/", StringComparison.OrdinalIgnoreCase))
        {
            var reviewParts = route.Split('/', StringSplitOptions.RemoveEmptyEntries);
            if (reviewParts.Length == 5 && reviewParts[2].Equals("companies", StringComparison.OrdinalIgnoreCase)
                && reviewParts[4].Equals("interviews", StringComparison.OrdinalIgnoreCase) && HttpMethods.IsPost(method)) return true;
            if (reviewParts.Length == 4 && reviewParts[2].Equals("pending", StringComparison.OrdinalIgnoreCase)
                && reviewParts[3].Equals("interviews", StringComparison.OrdinalIgnoreCase) && HttpMethods.IsGet(method)) return true;
            if (reviewParts.Length == 4 && reviewParts[2].Equals("interviews", StringComparison.OrdinalIgnoreCase)
                && reviewParts[3].EndsWith("/moderation", StringComparison.OrdinalIgnoreCase) && HttpMethods.IsPatch(method)) return true;
            if (reviewParts.Length == 4 && reviewParts[3].Equals("helpful", StringComparison.OrdinalIgnoreCase) && HttpMethods.IsPost(method)) return true;
            if ((reviewParts.Length == 4 && reviewParts[3].Equals("moderation", StringComparison.OrdinalIgnoreCase)
                || reviewParts.Length == 5 && reviewParts[2].Equals("interviews", StringComparison.OrdinalIgnoreCase) && reviewParts[4].Equals("moderation", StringComparison.OrdinalIgnoreCase))
                && HttpMethods.IsPatch(method)) return true;
        }

        if (!route.StartsWith("/api/jobs/", StringComparison.OrdinalIgnoreCase)) return false;
        var parts = route.Split('/', StringSplitOptions.RemoveEmptyEntries);
        if (parts.Length == 4 && parts[3].Equals("apply", StringComparison.OrdinalIgnoreCase) && HttpMethods.IsPost(method)) return true;
        if (parts.Length == 4 && parts[3].Equals("status", StringComparison.OrdinalIgnoreCase) && HttpMethods.IsPatch(method)) return true;
        if (parts.Length == 4 && parts[3].Equals("applications", StringComparison.OrdinalIgnoreCase) && HttpMethods.IsGet(method)) return true;
        if (parts.Length == 5 && parts[3].Equals("notifications", StringComparison.OrdinalIgnoreCase) && parts[4].Equals("read", StringComparison.OrdinalIgnoreCase) && HttpMethods.IsPatch(method)) return true;
        return parts.Length == 6 && parts[3].Equals("applications", StringComparison.OrdinalIgnoreCase)
               && parts[5].Equals("status", StringComparison.OrdinalIgnoreCase) && HttpMethods.IsPatch(method);
    }

    private static async Task Unauthorized(HttpContext context)
    {
        context.Response.StatusCode = StatusCodes.Status401Unauthorized;
        await context.Response.WriteAsJsonAsync(new { code = "unauthenticated", message = "Inicia sesión para continuar.", fieldErrors = new { } });
    }

    private static async Task Unavailable(HttpContext context)
    {
        context.Response.StatusCode = StatusCodes.Status503ServiceUnavailable;
        await context.Response.WriteAsJsonAsync(new { code = "identity_unavailable", message = "No se pudo validar la sesión en este momento.", fieldErrors = new { } });
    }

    private static async Task NotFound(HttpContext context)
    {
        context.Response.StatusCode = StatusCodes.Status404NotFound;
        await context.Response.WriteAsJsonAsync(new { code = "not_found", message = "No se encontró el recurso solicitado.", fieldErrors = new { } });
    }

    private sealed record GatewayAccount(string Id, string Name, string Email);
}
