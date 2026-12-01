using Jobly.Gateway;
using Microsoft.AspNetCore.HttpOverrides;

var builder = WebApplication.CreateBuilder(args);
var identityBaseUrl = builder.Configuration["Services:IdentityBaseUrl"] ?? "http://localhost:5101";
builder.Services.AddHttpClient("IdentitySession", client =>
{
    client.BaseAddress = new Uri($"{identityBaseUrl.TrimEnd('/')}/", UriKind.Absolute);
    client.Timeout = TimeSpan.FromSeconds(5);
});

builder.Services.Configure<ForwardedHeadersOptions>(options =>
{
    options.ForwardedHeaders = ForwardedHeaders.XForwardedFor | ForwardedHeaders.XForwardedProto;
    options.KnownProxies.Clear();
    options.KnownIPNetworks.Clear();
});

builder.Services.AddReverseProxy()
    .LoadFromConfig(builder.Configuration.GetSection("ReverseProxy"));

var configuredOrigins = builder.Configuration["CORS_ALLOWED_ORIGINS"];
var origins = !string.IsNullOrWhiteSpace(configuredOrigins)
    ? configuredOrigins.Split(',', StringSplitOptions.TrimEntries | StringSplitOptions.RemoveEmptyEntries)
    : builder.Environment.IsDevelopment()
        ? ["http://localhost:3000", "http://localhost:5173"]
        : Array.Empty<string>();
builder.Services.AddCors(o => o.AddDefaultPolicy(p =>
    p.WithOrigins(origins).AllowAnyHeader().AllowAnyMethod().AllowCredentials()));

var app = builder.Build();

app.UseForwardedHeaders();
app.UseCors();
app.UseMiddleware<TrustedUserHeaderMiddleware>();
app.MapGet("/health", () => Results.Ok(new { service = "Gateway", status = "ok" }));
app.MapReverseProxy();

app.Run();
