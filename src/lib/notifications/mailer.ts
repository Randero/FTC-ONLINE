import 'server-only';
import nodemailer, { type Transporter } from 'nodemailer';
import { env } from '@/lib/env';

/** True when an outgoing mail server has been set up (SMTP_HOST, and normally SMTP_USER / SMTP_PASSWORD / SMTP_FROM). */
export function smtpConfigured(): boolean {
  return Boolean(env().SMTP_HOST);
}

let transporter: Transporter | undefined;

function transport(): Transporter {
  if (!transporter) {
    const e = env();
    transporter = nodemailer.createTransport({
      host: e.SMTP_HOST,
      port: e.SMTP_PORT,
      secure: e.SMTP_SECURE === 'true',
      auth: e.SMTP_USER ? { user: e.SMTP_USER, pass: e.SMTP_PASSWORD } : undefined,
      connectionTimeout: 10_000,
      greetingTimeout: 10_000,
      socketTimeout: 15_000,
    });
  }
  return transporter;
}

const escapeHtml = (s: string) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);

export interface Mail {
  to: string;
  subject: string;
  /** plain text; blank lines separate paragraphs */
  text: string;
  /** a button under the message */
  link?: { label: string; url: string };
  urgent?: boolean;
  organisation: string;
}

/** The email body in the system's blue, with the message in plain paragraphs. No patient details are ever put in by this function. */
export function renderMail(mail: Mail): { subject: string; text: string; html: string } {
  const paragraphs = mail.text.split(/\n{2,}/).map((p) => p.trim()).filter(Boolean);
  const accent = mail.urgent ? '#b91c1c' : '#1f65bd';
  const html = `<!doctype html><html><body style="margin:0;background:#e6ecf4;font-family:Segoe UI,Arial,sans-serif;color:#1b2a41">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center" style="padding:24px 12px">
<table role="presentation" width="560" cellpadding="0" cellspacing="0" style="max-width:560px;background:#f5f8fc;border-radius:14px;overflow:hidden">
<tr><td style="background:linear-gradient(100deg,${accent},#4fb0f2);padding:18px 24px;color:#fff;font-size:15px;font-weight:600">${escapeHtml(mail.organisation)}${mail.urgent ? ' &middot; URGENT' : ''}</td></tr>
<tr><td style="padding:24px"><h1 style="margin:0 0 14px;font-size:19px">${escapeHtml(mail.subject)}</h1>
${paragraphs.map((p) => `<p style="margin:0 0 12px;line-height:1.55;font-size:14.5px">${escapeHtml(p).replace(/\n/g, '<br>')}</p>`).join('')}
${mail.link ? `<p style="margin:18px 0 0"><a href="${escapeHtml(mail.link.url)}" style="background:${accent};color:#fff;text-decoration:none;padding:10px 18px;border-radius:10px;font-weight:600;font-size:14px;display:inline-block">${escapeHtml(mail.link.label)}</a></p>` : ''}
</td></tr>
<tr><td style="padding:14px 24px;border-top:1px solid #d3dce9;color:#55657d;font-size:12px">You get this because you are on the clinic team. You can change which alerts you receive, set quiet hours or mute them in the system under Alerts and preferences.</td></tr>
</table></td></tr></table></body></html>`;
  const text = `${mail.subject}\n\n${paragraphs.join('\n\n')}${mail.link ? `\n\n${mail.link.label}: ${mail.link.url}` : ''}\n\n-- You can change your alerts in the system under Alerts and preferences.`;
  return { subject: mail.urgent ? `[URGENT] ${mail.subject}` : mail.subject, text, html };
}

/** Sends one email. Throws with a short readable reason when the mail server refuses or cannot be reached. */
export async function sendMail(mail: Mail): Promise<void> {
  const e = env();
  if (!e.SMTP_HOST) throw new Error('Outgoing mail is not set up.');
  const body = renderMail(mail);
  await transport().sendMail({ from: e.SMTP_FROM ?? e.SMTP_USER ?? `no-reply@${new URL(e.NEXT_PUBLIC_APP_URL).hostname}`, to: mail.to, ...body });
}
