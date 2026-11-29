import fs from "node:fs";
import path from "node:path";
import { createHmac, createHash, randomUUID, timingSafeEqual } from "node:crypto";
import { ALLOWED_FILE_TYPES, STORAGE_DIR } from "@/lib/constants";

const APP_SECRET =
  process.env.APP_SECRET ?? process.env.STORAGE_SECRET ?? "sipak-dev-secret-change-me";

export function storageRoot(): string {
  const root = path.join(process.cwd(), STORAGE_DIR);
  fs.mkdirSync(root, { recursive: true });
  return root;
}

export type StoredFile = {
  fileName: string;
  filePath: string;
  mimeType: string;
  sizeBytes: number;
  checksum: string;
};

export function validateUpload(file: File, maxSizeMb = 10): { ok: boolean; message?: string } {
  if (file.size <= 0) return { ok: false, message: "Berkas kosong" };
  if (file.size > maxSizeMb * 1024 * 1024) {
    return { ok: false, message: `Ukuran berkas melebihi batas ${maxSizeMb} MB` };
  }
  const ext = path.extname(file.name).toLowerCase();
  const dangerous = [".exe", ".sh", ".bat", ".js", ".ts", ".php", ".jsp"];
  if (dangerous.includes(ext)) {
    return { ok: false, message: `Jenis berkas ${ext} tidak diizinkan` };
  }
  if (file.type && !ALLOWED_FILE_TYPES.includes(file.type)) {
    return { ok: false, message: `Tipe MIME ${file.type} tidak diizinkan` };
  }
  return { ok: true };
}

/** Menyimpan berkas ke penyimpanan privat (di luar direktori public). */
export async function storeUploadedFile(
  file: File,
  folder: string,
  maxSizeMb = 10,
): Promise<StoredFile> {
  const validation = validateUpload(file, maxSizeMb);
  if (!validation.ok) throw new Error(validation.message ?? "Berkas tidak valid");

  const safeFolder = folder.replace(/[^a-zA-Z0-9-_]/g, "");
  const dir = path.join(storageRoot(), safeFolder || "misc");
  fs.mkdirSync(dir, { recursive: true });

  const ext = path.extname(file.name).toLowerCase().slice(0, 10);
  const storedName = `${randomUUID()}${ext}`;
  const absolute = path.join(dir, storedName);

  const buffer = Buffer.from(await file.arrayBuffer());
  await fs.promises.writeFile(absolute, buffer);

  return {
    fileName: file.name,
    filePath: path.relative(process.cwd(), absolute),
    mimeType: file.type || "application/octet-stream",
    sizeBytes: buffer.byteLength,
    checksum: createHash("sha256").update(buffer).digest("hex"),
  };
}

export function readStoredFile(relativePath: string): Buffer | null {
  const absolute = path.join(process.cwd(), relativePath);
  const root = path.join(process.cwd(), STORAGE_DIR);
  // Cegah path traversal
  if (!absolute.startsWith(root)) return null;
  if (!fs.existsSync(absolute)) return null;
  return fs.readFileSync(absolute);
}

export function deleteStoredFile(relativePath: string): void {
  const absolute = path.join(process.cwd(), relativePath);
  const root = path.join(process.cwd(), STORAGE_DIR);
  if (!absolute.startsWith(root)) return;
  if (fs.existsSync(absolute)) fs.unlinkSync(absolute);
}

/** Tautan unduh bertanda tangan (signed URL) dengan masa berlaku terbatas. */
export function createSignedToken(documentId: string, expiresInSeconds = 300): string {
  const expires = Math.floor(Date.now() / 1000) + expiresInSeconds;
  const signature = createHmac("sha256", APP_SECRET)
    .update(`${documentId}.${expires}`)
    .digest("hex");
  return `${documentId}.${expires}.${signature}`;
}

export function verifySignedToken(token: string): { documentId: string } | null {
  const parts = token.split(".");
  if (parts.length !== 3) return null;
  const [documentId, expiresRaw, signature] = parts;
  const expires = Number(expiresRaw);
  if (!Number.isFinite(expires) || expires < Math.floor(Date.now() / 1000)) return null;
  const expected = createHmac("sha256", APP_SECRET)
    .update(`${documentId}.${expires}`)
    .digest("hex");
  const a = Buffer.from(expected, "hex");
  const b = Buffer.from(signature ?? "", "hex");
  if (a.length !== b.length || !timingSafeEqual(a, b)) return null;
  return { documentId };
}

export function signedDownloadUrl(documentId: string, expiresInSeconds = 300): string {
  return `/api/v1/documents/${documentId}/download?token=${createSignedToken(documentId, expiresInSeconds)}`;
}
