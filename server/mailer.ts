import crypto from 'node:crypto';
import nodemailer from 'nodemailer';

export interface VerificationEmailResult {
  sent: boolean;
  mode: 'smtp_sent' | 'admin_relay';
  recipientMasked: string;
}

export function maskEmail(email: string): string {
  const clean = email.trim().toLowerCase();
  const [local, domain] = clean.split('@');
  if (!local || !domain) return '***';
  const visible = local.length <= 2 ? local[0] || '*' : local.slice(0, 2);
  return `${visible}***@${domain}`;
}

export function generateRandomCode(): string {
  return String(crypto.randomInt(100000, 1000000));
}

export function hashVerificationCode(code: string): { hash: string; salt: string } {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(code, salt, 32).toString('hex');
  return { hash, salt };
}

export function verifyHashedCode(code: string, expectedHash: string, salt: string): boolean {
  if (!code || !expectedHash || !salt) return false;
  try {
    const derived = crypto.scryptSync(code.trim(), salt, 32);
    const stored = Buffer.from(expectedHash, 'hex');
    if (derived.length !== stored.length) return false;
    return crypto.timingSafeEqual(derived, stored);
  } catch {
    return false;
  }
}

export function isSmtpConfigured(): boolean {
  const user = (process.env.SMTP_USER || '').trim();
  const pass = (process.env.SMTP_PASS || '').trim();
  return Boolean(user && pass);
}

/**
 * In-memory short-lived relay store ONLY used when SMTP is not yet configured.
 * Allows an authenticated admin to view the code inside the Admin Panel for preview testing.
 * Never written to disk and never returned to public or applicant endpoints.
 */
const previewRelayCodes = new Map<string, { code: string; expiresAt: number }>();

export function setPreviewRelayCode(applicationId: string, code: string, expiresAtMs: number) {
  if (isSmtpConfigured()) return;
  previewRelayCodes.set(applicationId, { code, expiresAt: expiresAtMs });
}

export function getPreviewRelayCode(applicationId: string): string | null {
  if (isSmtpConfigured()) return null;
  const entry = previewRelayCodes.get(applicationId);
  if (!entry) return null;
  if (Date.now() > entry.expiresAt) {
    previewRelayCodes.delete(applicationId);
    return null;
  }
  return entry.code;
}

export function clearPreviewRelayCode(applicationId: string) {
  previewRelayCodes.delete(applicationId);
}

export async function sendApplicationCodeEmail(params: {
  toEmail: string;
  code: string;
  eventTitle: string;
  city: string;
  province: string;
  expiresMins: number;
}): Promise<VerificationEmailResult> {
  const recipientMasked = maskEmail(params.toEmail);
  const user = (process.env.SMTP_USER || '').trim();
  const pass = (process.env.SMTP_PASS || '').trim();

  if (!user || !pass) {
    return {
      sent: false,
      mode: 'admin_relay',
      recipientMasked,
    };
  }

  const host = (process.env.SMTP_HOST || '').trim() || 'smtp.gmail.com';
  const port = Number(process.env.SMTP_PORT || 465);
  const secure = port === 465;
  const from = (process.env.SMTP_FROM || '').trim() || `One Short Pakistan <${user}>`;

  const transporter = nodemailer.createTransport({
    host,
    port,
    secure,
    auth: { user, pass },
  });

  const safeTitle = params.eventTitle.replace(/[<>]/g, '');
  const safeLocation = `${params.city}, ${params.province}`.replace(/[<>]/g, '');

  await transporter.sendMail({
    from,
    to: params.toEmail,
    subject: `One Short verification code: ${params.code}`,
    text: [
      `Assalam-o-Alaikum,`,
      ``,
      `Your One Short verification code to submit "${safeTitle}" (${safeLocation}) for admin approval is:`,
      ``,
      `${params.code}`,
      ``,
      `This code expires in ${params.expiresMins} minutes. Once verified, an admin will review and approve your event before it goes live.`,
      ``,
      `— One Short Pakistan`,
    ].join('\n'),
    html: `
      <div style="font-family: Arial, sans-serif; background:#090D0C; color:#F2F6F4; padding:24px; border-radius:12px;">
        <h2 style="margin:0 0 8px; color:#00E58F;">One Short Pakistan</h2>
        <p style="margin:0 0 16px; color:#CBD6D2;">Use this verification code to confirm your event application for <strong>${safeTitle}</strong> (${safeLocation}):</p>
        <div style="font-size:32px; font-weight:800; letter-spacing:8px; color:#052217; background:#00E58F; display:inline-block; padding:14px 24px; border-radius:10px;">
          ${params.code}
        </div>
        <p style="margin:18px 0 0; font-size:13px; color:#8F9E98;">
          Expires in ${params.expiresMins} minutes. After matching this code in the app, your event moves to our admin approval queue.
        </p>
      </div>
    `,
  });

  return {
    sent: true,
    mode: 'smtp_sent',
    recipientMasked,
  };
}
