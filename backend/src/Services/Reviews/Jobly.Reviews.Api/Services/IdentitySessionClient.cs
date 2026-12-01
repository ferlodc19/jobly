using System.Net;
using System.Net.Http.Json;

namespace Jobly.Reviews.Api.Services;

public sealed class IdentitySessionClient(HttpClient httpClient)
{
    public async Task<string?> GetRoleAsync(string userId, CancellationToken cancellationToken)
    {
        using var request = new HttpRequestMessage(HttpMethod.Get, "api/identity/role");
        request.Headers.TryAddWithoutValidation("X-User-Id", userId);
        using var response = await httpClient.SendAsync(request, cancellationToken);
        if (response.StatusCode == HttpStatusCode.Unauthorized) return null;
        response.EnsureSuccessStatusCode();
        var role = await response.Content.ReadFromJsonAsync<IdentityRole>(cancellationToken: cancellationToken);
        return role?.Role;
    }

    public async Task<IdentityAccount?> GetAccountAsync(string sessionToken, CancellationToken cancellationToken)
    {
        if (sessionToken.Length != 43 || sessionToken.Any(character =>
                !char.IsAsciiLetterOrDigit(character) && character is not '-' and not '_'))
            return null;

        using var request = new HttpRequestMessage(HttpMethod.Get, "api/identity/me");
        request.Headers.TryAddWithoutValidation("Cookie", $"jobly.session={sessionToken}");
        using var response = await httpClient.SendAsync(request, cancellationToken);
        if (response.StatusCode == HttpStatusCode.Unauthorized) return null;
        response.EnsureSuccessStatusCode();
        return await response.Content.ReadFromJsonAsync<IdentityAccount>(cancellationToken: cancellationToken)
               ?? throw new HttpRequestException("Identity returned an empty account response.");
    }
}

public sealed record IdentityAccount(string Id, string Name, string Email);
internal sealed record IdentityRole(string Role);
