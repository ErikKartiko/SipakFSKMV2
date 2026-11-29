import fs from "node:fs";
import path from "node:path";
import { pool } from "@/db";

/**
 * Menjalankan seluruh berkas SQL migration secara berurutan.
 * Semua statement bersifat idempotent sehingga aman dipanggil saat boot server.
 */
export async function runMigrations(): Promise<void> {
  const dir = path.join(process.cwd(), "src", "db", "migrations");
  if (!fs.existsSync(dir)) return;

  const files = fs
    .readdirSync(dir)
    .filter((f) => f.endsWith(".sql"))
    .sort();

  for (const file of files) {
    const sql = fs.readFileSync(path.join(dir, file), "utf8");
    await pool.query(sql);
  }
}

/** Mengecek apakah tabel inti sudah tersedia. */
export async function isDatabaseReady(): Promise<boolean> {
  try {
    const res = await pool.query(
      `SELECT to_regclass('public.requests') AS requests_table`,
    );
    return Boolean(res.rows[0]?.requests_table);
  } catch {
    return false;
  }
}
