namespace Jobly.Identity.Api.Services;

public interface IPasswordResetEmailSender
{
    Task SendAsync(PasswordResetEmail email, CancellationToken cancellationToken);
}

public sealed record PasswordResetEmail(string RecipientEmail, string? RecipientName, string Token);
