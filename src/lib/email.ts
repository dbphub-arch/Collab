import nodemailer from "nodemailer";

let transporter: nodemailer.Transporter | null = null;

function getTransporter() {
  if (!process.env.SMTP_HOST) return null;
  if (!transporter) {
    transporter = nodemailer.createTransport({
      host: process.env.SMTP_HOST,
      port: Number(process.env.SMTP_PORT ?? 587),
      secure: Number(process.env.SMTP_PORT) === 465,
      auth: process.env.SMTP_USER
        ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASSWORD }
        : undefined,
    });
  }
  return transporter;
}

export async function sendEmail(to: string, subject: string, html: string, text?: string) {
  const client = getTransporter();
  if (!client) {
    // No SMTP configured (e.g. local dev) — log instead of failing the request.
    console.log(`[email:dev] to=${to} subject="${subject}"\n${text ?? html}`);
    return;
  }
  await client.sendMail({
    from: process.env.EMAIL_FROM ?? "Preordrz <orders@preordrz.com>",
    to,
    subject,
    html,
    text,
  });
}
