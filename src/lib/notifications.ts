import { db } from "@/db";
import { emailLogs, notifications } from "@/db/schema";
import { getSettings } from "@/lib/settings";

export type NotificationInput = {
  userId: string;
  type: string;
  title: string;
  message?: string | null;
  linkUrl?: string | null;
  requestId?: string | null;
};

/** Notifikasi dalam aplikasi. */
export async function createNotifications(items: NotificationInput[]): Promise<void> {
  if (items.length === 0) return;
  await db.insert(notifications).values(
    items.map((i) => ({
      userId: i.userId,
      type: i.type,
      title: i.title,
      message: i.message ?? null,
      linkUrl: i.linkUrl ?? null,
      requestId: i.requestId ?? null,
      channel: "IN_APP",
    })),
  );
}

export type EmailInput = {
  to: string;
  subject: string;
  html: string;
  template?: string;
  entityType?: string;
  entityId?: string;
};

function smtpConfigured(): boolean {
  return Boolean(process.env.SMTP_HOST && process.env.SMTP_USER);
}

/**
 * Mengirim email melalui SMTP yang dapat dikonfigurasi.
 * Bila SMTP belum dikonfigurasi, status dicatat SKIPPED — sistem TIDAK pernah
 * mengklaim email terkirim bila pengiriman gagal.
 */
export async function sendEmail(input: EmailInput): Promise<"SENT" | "FAILED" | "SKIPPED"> {
  const logBase = {
    toEmail: input.to,
    subject: input.subject,
    template: input.template ?? null,
    entityType: input.entityType ?? null,
    entityId: input.entityId ?? null,
    provider: smtpConfigured() ? "smtp" : "none",
  };

  if (!smtpConfigured()) {
    await db.insert(emailLogs).values({
      ...logBase,
      status: "SKIPPED",
      error: "SMTP belum dikonfigurasi (SMTP_HOST/SMTP_USER kosong). Notifikasi tetap tersedia di dalam aplikasi.",
    });
    return "SKIPPED";
  }

  try {
    const nodemailer = await import("nodemailer");
    const transport = nodemailer.createTransport({
      host: process.env.SMTP_HOST,
      port: Number(process.env.SMTP_PORT ?? 587),
      secure: String(process.env.SMTP_PORT ?? "587") === "465",
      auth: {
        user: process.env.SMTP_USER,
        pass: process.env.SMTP_PASSWORD,
      },
    });

    await transport.sendMail({
      from: process.env.EMAIL_FROM ?? `SIPAK FASILKOM <${process.env.SMTP_USER}>`,
      to: input.to,
      subject: input.subject,
      html: input.html,
    });

    await db.insert(emailLogs).values({ ...logBase, status: "SENT", sentAt: new Date() });
    return "SENT";
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    await db.insert(emailLogs).values({ ...logBase, status: "FAILED", error: message });
    console.error("[email] pengiriman gagal:", message);
    return "FAILED";
  }
}

export function emailLayout(title: string, bodyHtml: string, footnote: string): string {
  return `<!doctype html>
<html lang="id"><body style="margin:0;background:#f1f5f9;font-family:Arial,Helvetica,sans-serif;color:#0f172a">
  <div style="max-width:640px;margin:0 auto;padding:24px">
    <div style="background:#0f2447;color:#fff;padding:20px 24px;border-radius:10px 10px 0 0">
      <div style="font-size:12px;letter-spacing:.12em;text-transform:uppercase;opacity:.8">SIPAK FASILKOM</div>
      <div style="font-size:18px;font-weight:700;margin-top:4px">${title}</div>
    </div>
    <div style="background:#fff;padding:24px;border:1px solid #e2e8f0;border-top:0;font-size:14px;line-height:1.65">
      ${bodyHtml}
    </div>
    <div style="padding:16px 8px;font-size:12px;color:#64748b">${footnote}</div>
  </div>
</body></html>`;
}

export type RequestEventEmail = {
  to: string;
  registrationNumber: string | null;
  activityName: string;
  statusLabel: string;
  detailUrl: string;
  heading: string;
  message?: string | null;
};

/** Email standar berisi nomor pengajuan, nama kegiatan, status, dan tautan detail. */
export async function sendRequestEventEmail(input: RequestEventEmail): Promise<"SENT" | "FAILED" | "SKIPPED"> {
  const settings = await getSettings();
  const body = `
    <p>Yth. Pengguna SIPAK,</p>
    <p>${input.message ?? input.heading}</p>
    <table style="width:100%;border-collapse:collapse;margin:16px 0;font-size:14px">
      <tr><td style="padding:6px 0;color:#64748b;width:40%">Nomor Pengajuan</td><td style="padding:6px 0;font-weight:700">${input.registrationNumber ?? "-"}</td></tr>
      <tr><td style="padding:6px 0;color:#64748b">Nama Kegiatan</td><td style="padding:6px 0">${input.activityName}</td></tr>
      <tr><td style="padding:6px 0;color:#64748b">Status</td><td style="padding:6px 0"><strong>${input.statusLabel}</strong></td></tr>
    </table>
    <p><a href="${input.detailUrl}" style="display:inline-block;background:#264d94;color:#fff;padding:10px 18px;border-radius:8px;text-decoration:none;font-weight:600">Lihat Detail Pengajuan</a></p>`;

  return sendEmail({
    to: input.to,
    subject: `[SIPAK] ${input.heading} — ${input.registrationNumber ?? "Draft"}`,
    html: emailLayout(
      input.heading,
      body,
      `Email ini dikirim otomatis oleh SIPAK FASILKOM ${settings.facultyName} ${settings.institutionName}. Mohon tidak membalas email ini.`,
    ),
    template: "request_event",
    entityType: "request",
  });
}
