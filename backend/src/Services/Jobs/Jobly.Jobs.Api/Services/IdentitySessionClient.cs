using System.Net;
using System.Net.Http.Json;

namespace Jobly.Jobs.Api.Services;

public sealed class IdentitySessionClient(HttpClient httpClient)
{
    private const string SessionCookieName = "jobly.session";

    public async Task<IdentityAccount?> GetAccountAsync(string sessionToken, CancellationToken cancellationToken)
    {
        if (sessionToken.Length != 43 || sessionToken.Any(character =>
                !char.IsAsciiLetterOrDigit(character) && character is not '-' and not '_'))
        {
            return null;
        }

        using var request = new HttpRequestMessage(HttpMethod.Get, "api/identity/me");
        request.Headers.TryAddWithoutValidation("Cookie", $"{SessionCookieName}={sessionToken}");
        using var response = await httpClient.SendAsync(request, cancellationToken);

        if (response.StatusCode == HttpStatusCode.Unauthorized)
        {
            return null;
        }

        response.EnsureSuccessStatusCode();
        return await response.Content.ReadFromJsonAsync<IdentityAccount>(cancellationToken: cancellationToken)
               ?? throw new HttpRequestException("Identity returned an empty account response.");
    }

    public async Task<IdentityCv?> GetCvAsync(string userId, CancellationToken cancellationToken)
    {
        using var request = new HttpRequestMessage(HttpMethod.Get, "api/identity/cv");
        request.Headers.TryAddWithoutValidation("X-User-Id", userId);
        using var response = await httpClient.SendAsync(request, cancellationToken);
        if (response.StatusCode == HttpStatusCode.NotFound)
        {
            var error = await response.Content.ReadFromJsonAsync<IdentityError>(cancellationToken: cancellationToken);
            if (error?.Code == "CV_NOT_FOUND") return null;
        }
        response.EnsureSuccessStatusCode();
        return await response.Content.ReadFromJsonAsync<IdentityCv?>(cancellationToken: cancellationToken);
    }
}

public sealed record IdentityAccount(string Id, string Name, string Email);
public sealed record IdentityCv(
    string FullName,
    string Email,
    string Title,
    string Summary,
    string? Location,
    string? Phone,
    string[] Skills,
    IdentityCvExperience[] Experience,
    IdentityCvEducation[] Education,
    string UpdatedAt);
internal sealed record IdentityError(string Code, string Message);
public sealed record IdentityCvExperience(
    string Position,
    string Company,
    string? Location,
    string Start,
    string? End,
    bool Current,
    string? Description);
public sealed record IdentityCvEducation(
    string Institution,
    string Program,
    string Start,
    string? End,
    string? Description);
