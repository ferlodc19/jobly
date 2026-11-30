using System.Net;
using System.Net.Mail;
using System.Text;

namespace Jobly.Identity.Api.Services;

public sealed class SmtpPasswordResetEmailSender(IConfiguration configuration) : IPasswordResetEmailSender
{
    private readonly string _host = configuration["Smtp:Host"] ?? "localhost";
    private readonly int _port = configuration.GetValue("Smtp:Port", 1025);
    private readonly string _fromAddress = configuration["Smtp:FromAddress"] ?? "no-reply@jobly.local";
    private readonly string _fromName = configuration["Smtp:FromName"] ?? "Jobly";
    private readonly string _frontendUrl = configuration["PasswordReset:FrontendUrl"] ?? "http://localhost:3000/acceso";

    public async Task SendAsync(PasswordResetEmail email, CancellationToken cancellationToken)
    {
        using var message = BuildMessage(email);
        using var smtpClient = new SmtpClient(_host, _port)
        {
            DeliveryMethod = SmtpDeliveryMethod.Network,
            EnableSsl = false,
            Timeout = 10_000,
        };

        await smtpClient.SendMailAsync(message, cancellationToken);
    }

    private MailMessage BuildMessage(PasswordResetEmail email)
    {
        var separator = _frontendUrl.Contains('?') ? '&' : '?';
        var resetUrl = $"{_frontendUrl}{separator}token={Uri.EscapeDataString(email.Token)}";
        var greeting = WebUtility.HtmlEncode(
            string.IsNullOrWhiteSpace(email.RecipientName) ? "Hola" : $"Hola {email.RecipientName}");

        return new MailMessage
        {
            From = new MailAddress(_fromAddress, _fromName),
            To = { new MailAddress(email.RecipientEmail) },
            Subject = "Restablece tu contraseña de Jobly",
            IsBodyHtml = true,
            Body = $"<p>{greeting},</p>" +
                   "<p>Recibimos una solicitud para restablecer la contraseña de tu cuenta Jobly.</p>" +
                   $"<p><a href=\"{WebUtility.HtmlEncode(resetUrl)}\">Crear una nueva contraseña</a></p>" +
                   "<p>Este enlace vence en 20 minutos y solo se puede usar una vez. Si no solicitaste este cambio, puedes ignorar este mensaje.</p>" +
                   "<p>Jobly</p>",
            BodyEncoding = Encoding.UTF8,
            SubjectEncoding = Encoding.UTF8,
        };
    }
}
