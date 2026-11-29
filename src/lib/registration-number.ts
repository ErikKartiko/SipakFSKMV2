import { sql } from "drizzle-orm";
import { db } from "@/db";

type Executor = {
  execute: (query: ReturnType<typeof sql>) => Promise<{ rows?: unknown[] } | unknown[]>;
};

/**
 * Membuat nomor registrasi atomik dengan format SIPAK/TAHUN/NOMOR-URUT.
 * Aman terhadap pengajuan simultan: klausa ON CONFLICT mengunci baris counter
 * tahun berjalan sehingga dua transaksi tidak memperoleh nomor yang sama.
 */
export async function nextRegistrationNumber(
  executor: Executor = db,
  year: number = new Date().getFullYear(),
): Promise<string> {
  const result = await executor.execute(
    sql`INSERT INTO registration_counters (year, last_number)
        VALUES (${year}, 1)
        ON CONFLICT (year)
        DO UPDATE SET last_number = registration_counters.last_number + 1, updated_at = now()
        RETURNING last_number`,
  );

  const rows = Array.isArray(result) ? result : ((result?.rows ?? []) as unknown[]);
  const row = rows[0] as { last_number?: number } | undefined;
  const number = row?.last_number ?? 1;
  return `SIPAK/${year}/${String(number).padStart(5, "0")}`;
}
