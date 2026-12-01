using Jobly.Gateway;

var builder = WebApplication.CreateBuilder(args);
var identityBaseUrl = builder.Configuration["Services:IdentityBaseUrl"] ?? "http://localhost:5101";
builder.Services.AddHttpClient("IdentitySession", client =>
{
    client.BaseAddress = new Uri($"{identityBaseUrl.TrimEnd('/')}/", UriKind.Absolute);
    client.Timeout = TimeSpan.FromSeconds(5);
});

builder.Services.AddReverseProxy()
    .LoadFromConfig(builder.Configuration.GetSection("ReverseProxy"));

var origins = builder.Configuration.GetSection("Cors:Origins").Get<string[]>()
              ?? new[] { "http://localhost:5173" };
builder.Services.AddCors(o => o.AddDefaultPolicy(p =>
    p.WithOrigins(origins).AllowAnyHeader().AllowAnyMethod().AllowCredentials()));

var app = builder.Build();

app.UseCors();
app.UseMiddleware<TrustedUserHeaderMiddleware>();
app.MapGet("/health", () => Results.Ok(new { service = "Gateway", status = "ok" }));
app.MapReverseProxy();

app.Run();
