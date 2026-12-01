using System.Net.Http.Json;

namespace Jobly.Reviews.Api.Services;

public sealed class CompanyDirectoryClient(HttpClient httpClient)
{
    public async Task<CompanySummary[]> GetSummariesAsync(IEnumerable<string> companyIds, CancellationToken cancellationToken)
    {
        var ids = companyIds.Distinct(StringComparer.Ordinal).ToArray();
        if (ids.Length == 0) return [];
        var query = Uri.EscapeDataString(string.Join(',', ids));
        return await httpClient.GetFromJsonAsync<CompanySummary[]>(
                   $"internal/companies/summaries?ids={query}", cancellationToken)
               ?? throw new HttpRequestException("Companies returned an empty summary response.");
    }
}

public sealed record CompanySummary(string Id, string Slug, string Name);
