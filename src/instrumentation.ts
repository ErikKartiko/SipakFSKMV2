/**
 * Bootstrap server: memastikan skema database dan data master tersedia
 * setiap kali aplikasi dijalankan (idempotent).
 */
export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;

  try {
    const { runMigrations } = await import("@/db/migrate");
    await runMigrations();

    const { runSeed } = await import("@/db/seed");
    const result = await runSeed();
    console.log(
      `[SIPAK] Database siap. Migration diterapkan, seed idempotent dijalankan (${result.users} akun master).`,
    );
  } catch (error) {
    console.error(
      "[SIPAK] Inisialisasi database gagal. Periksa DATABASE_URL dan pastikan PostgreSQL aktif.",
      error instanceof Error ? error.message : error,
    );
  }
}
