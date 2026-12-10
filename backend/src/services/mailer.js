import { SESClient, SendEmailCommand } from "@aws-sdk/client-ses";
import { config } from "../config.js";

const sesClient = config.sesFromEmail
  ? new SESClient({
      region: config.awsRegion,
      ...(config.sesEndpoint ? { endpoint: config.sesEndpoint } : {})
    })
  : null;

export async function sendAlertEmail({ to, subject, textBody }) {
  if (!to) return { skipped: true, reason: "missing recipient" };

  if (!sesClient || !config.sesFromEmail) {
    console.log(`[MAILER:DRY-RUN] To=${to} | Subject=${subject}\n${textBody}`);
    return { skipped: true, reason: "SES_FROM_EMAIL not configured" };
  }

  const command = new SendEmailCommand({
    Source: config.sesFromEmail,
    Destination: { ToAddresses: [to] },
    Message: {
      Subject: { Data: subject },
      Body: { Text: { Data: textBody } }
    }
  });
  return sesClient.send(command);
}
