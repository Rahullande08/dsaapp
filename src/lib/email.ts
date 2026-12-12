import nodemailer from "nodemailer";

export interface EmailPayload {
  to: string;
  subject: string;
  text: string;
  html?: string;
}

export async function sendEmail(payload: EmailPayload): Promise<{
  sent: boolean;
  devPreviewUrl?: string;
}> {
  const host = process.env.SMTP_HOST;
  const from = process.env.EMAIL_FROM || "RoadMentor <no-reply@roadmentor.local>";

  if (!host) {
    console.info(
      `[RoadMentor Email Dev Fallback]\nTo: ${payload.to}\nSubject: ${payload.subject}\n${payload.text}\n`
    );
    return { sent: true };
  }

  const port = Number(process.env.SMTP_PORT || 587);
  const transporter = nodemailer.createTransport({
    host,
    port,
    secure: port === 465,
    auth:
      process.env.SMTP_USER && process.env.SMTP_PASS
        ? {
            user: process.env.SMTP_USER,
            pass: process.env.SMTP_PASS,
          }
        : undefined,
  });

  await transporter.sendMail({
    from,
    to: payload.to,
    subject: payload.subject,
    text: payload.text,
    html: payload.html,
  });

  return { sent: true };
}

