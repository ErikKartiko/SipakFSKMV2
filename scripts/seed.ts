import "dotenv/config";
import { runMigrations } from "../src/db/migrate";
import { runSeed } from "../src/db/seed";
import { pool } from "../src/db";

async function main() {
  console.log("[SIPAK] Menjalankan migration SQL...");
  await runMigrations();
  console.log("[SIPAK] Menjalankan seed data master...");
  const result = await runSeed();
  console.log(`[SIPAK] Selesai. Akun master: ${result.users}`);
  await pool.end();
  process.exit(0);
}

main().catch((error) => {
  console.error("[SIPAK] Gagal:", error);
  process.exit(1);
});
