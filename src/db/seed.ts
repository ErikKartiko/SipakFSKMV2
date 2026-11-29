import fs from "node:fs";
import path from "node:path";
import { eq, sql } from "drizzle-orm";
import { db } from "@/db";
import * as s from "@/db/schema";
import { hashPassword } from "@/lib/auth/password";
import { DEFAULT_SETTINGS } from "@/lib/settings";
import { ROLES } from "@/lib/constants";
import { addDaysToDate, jakartaToUtc, todayInJakarta } from "@/lib/utils";
import { storageRoot } from "@/lib/storage";

export const SEED_PASSWORD = "Sipak@2026";

const DEPARTMENTS = [
  { code: "IF", name: "Program Studi Informatika", type: "PRODI", headName: "Koordinator Program Studi Informatika" },
  { code: "SI", name: "Program Studi Sistem Informasi", type: "PRODI", headName: "Koordinator Program Studi Sistem Informasi" },
  { code: "TI", name: "Program Studi Teknologi Informasi", type: "PRODI", headName: "Koordinator Program Studi Teknologi Informasi" },
  { code: "DEK", name: "Dekanat FASILKOM", type: "UNIT", headName: "Dekan Fakultas Ilmu Komputer" },
  { code: "AKAD", name: "Bagian Akademik dan Kemahasiswaan", type: "UNIT", headName: "Kepala Bagian Tata Usaha" },
  { code: "TIK", name: "Unit TIK dan Sarana", type: "UNIT", headName: "Kepala Unit TIK" },
  { code: "LAB", name: "Laboratorium FASILKOM", type: "UNIT", headName: "Kepala Laboratorium" },
];

type RoomSeed = {
  code: string;
  name: string;
  floor: number;
  capacity: number;
  roomType: string;
  facilities: string[];
  minLeadTimeDays?: number;
  maxBookingHours?: number;
  requiresLabApproval?: boolean;
  allowedUserTypes?: string[];
};

type BuildingSeed = {
  code: string;
  name: string;
  address: string;
  description: string;
  sortOrder: number;
  rooms: RoomSeed[];
};

const BUILDINGS: BuildingSeed[] = [
  {
    code: "GL",
    name: "Gedung Lama FASILKOM",
    address: "Jl. Kalimantan No. 37, Kampus Tegalboto, Jember",
    description: "Gedung perkuliahan dan layanan akademik FASILKOM UNEJ.",
    sortOrder: 1,
    rooms: [
      { code: "GL-INT-1", name: "Ruang Internasional Lt. 1", floor: 1, capacity: 20, roomType: "MEETING", facilities: ["Proyektor", "AC", "Papan Tulis", "Kursi Rapat", "WiFi"], minLeadTimeDays: 2 },
      { code: "GL-BACA", name: "Ruang Baca", floor: 1, capacity: 15, roomType: "SPECIAL", facilities: ["AC", "Meja Baca", "Rak Buku", "WiFi"], minLeadTimeDays: 1 },
      { code: "GL-DOS-3", name: "Ruang Dosen 3", floor: 1, capacity: 10, roomType: "OFFICE", facilities: ["AC", "Meja Kerja", "WiFi"], minLeadTimeDays: 1 },
      { code: "GL-KOMDAS", name: "Ruang Komputasi Dasar", floor: 1, capacity: 25, roomType: "LABORATORY", facilities: ["25 Unit PC", "Proyektor", "AC", "WiFi Kelas"], minLeadTimeDays: 3, requiresLabApproval: true },
      { code: "GL-KUL-B1", name: "Ruang Kuliah B1", floor: 1, capacity: 50, roomType: "CLASSROOM", facilities: ["Proyektor", "AC", "Papan Tulis", "Sound System"], minLeadTimeDays: 2 },
      { code: "GL-KUL-B2", name: "Ruang Kuliah B2", floor: 2, capacity: 50, roomType: "CLASSROOM", facilities: ["Proyektor", "AC", "Papan Tulis", "Sound System"], minLeadTimeDays: 2 },
      { code: "GL-PPI", name: "Ruang Pengelola Informasi", floor: 1, capacity: 10, roomType: "OFFICE", facilities: ["AC", "PC Server", "Meja Kerja", "WiFi"], minLeadTimeDays: 2 },
      { code: "GL-PODCAST", name: "Ruang Podcast", floor: 1, capacity: 4, roomType: "SPECIAL", facilities: ["Mikrofon Podcast", "Audio Mixer", "AC", "Peredam Suara"], minLeadTimeDays: 2, maxBookingHours: 4 },
    ],
  },
  {
    code: "GB",
    name: "Gedung Baru FASILKOM",
    address: "Jl. Kalimantan No. 37, Kampus Tegalboto, Jember",
    description: "Gedung baru untuk layanan pimpinan, auditorium, dan kegiatan kolaboratif.",
    sortOrder: 2,
    rooms: [
      { code: "GB-DEKAN", name: "Ruang Dekan", floor: 1, capacity: 10, roomType: "OFFICE", facilities: ["AC", "Ruang Tamu", "WiFi"], minLeadTimeDays: 3, allowedUserTypes: ["LECTURER", "STAFF"] },
      { code: "GB-DCHUB", name: "Ruang DC-Hub", floor: 1, capacity: 10, roomType: "MEETING", facilities: ["Smart TV", "AC", "Meja Rapat", "WiFi"], minLeadTimeDays: 2 },
      { code: "GB-CWS", name: "Co Working Space", floor: 1, capacity: 20, roomType: "SPECIAL", facilities: ["AC", "Meja Kolaboratif", "Stop Kontak", "WiFi Cepat"], minLeadTimeDays: 1 },
      { code: "GB-INT-2", name: "Ruang Internasional Baru", floor: 2, capacity: 20, roomType: "MEETING", facilities: ["Proyektor", "AC", "Kursi Rapat", "Video Conference"], minLeadTimeDays: 2 },
      { code: "GB-BOOTCAMP", name: "Ruang Bootcamp", floor: 2, capacity: 60, roomType: "CLASSROOM", facilities: ["60 Unit PC", "Proyektor", "AC", "Sound System", "WiFi"], minLeadTimeDays: 3, requiresLabApproval: false },
      { code: "GB-AUDITORIUM", name: "Auditorium", floor: 1, capacity: 60, roomType: "AUDITORIUM", facilities: ["Panggung", "Proyektor", "Sound System", "AC", "Mikrofon Nirkabel", "Kursi Auditorium"], minLeadTimeDays: 5 },
    ],
  },
];

function holidayList(): { date: string; name: string; type: "NATIONAL" | "FAKULTAS" | "CUTI_BERSAMA" }[] {
  const year = new Date().getFullYear();
  return [
    { date: `${year}-01-01`, name: "Tahun Baru Masehi", type: "NATIONAL" },
    { date: `${year}-05-01`, name: "Hari Buruh Internasional", type: "NATIONAL" },
    { date: `${year}-06-01`, name: "Hari Lahir Pancasila", type: "NATIONAL" },
    { date: `${year}-08-17`, name: "Hari Kemerdekaan Republik Indonesia", type: "NATIONAL" },
    { date: `${year}-12-25`, name: "Hari Raya Natal", type: "NATIONAL" },
    { date: `${year}-03-19`, name: "Hari Suci Nyepi (perlu verifikasi)", type: "NATIONAL" },
    { date: `${year}-03-20`, name: "Idul Fitri 1447 H (perlu verifikasi)", type: "NATIONAL" },
    { date: `${year}-03-21`, name: "Cuti Bersama Idul Fitri (perlu verifikasi)", type: "CUTI_BERSAMA" },
    { date: `${year}-05-14`, name: "Kenaikan Isa Almasih (perlu verifikasi)", type: "NATIONAL" },
    { date: `${year}-05-27`, name: "Idul Adha 1447 H (perlu verifikasi)", type: "NATIONAL" },
    { date: `${year}-12-24`, name: "Cuti Bersama Natal (perlu verifikasi)", type: "CUTI_BERSAMA" },
    { date: `${year + 1}-01-01`, name: "Tahun Baru Masehi", type: "NATIONAL" },
  ];
}

const DOCUMENT_TEMPLATES = [
  { code: "TOR_KEGIATAN", name: "Template TOR Kegiatan", category: "TOR", content: "1. Latar Belakang\n2. Tujuan Kegiatan\n3. Sasaran Peserta\n4. Waktu dan Tempat\n5. Narasumber\n6. Rencana Anggaran Biaya\n7. Penutup" },
  { code: "PROPOSAL_KEGIATAN", name: "Template Proposal Kegiatan", category: "PROPOSAL", content: "Halaman Judul\nLatar Belakang\nNama dan Tema Kegiatan\nTujuan\nSasaran\nSusunan Panitia\nJadwal dan Tempat\nRencana Anggaran Biaya\nPenutup\nLembar Pengesahan" },
  { code: "RUNDOWN", name: "Template Rundown Acara", category: "RUNDOWN", content: "Waktu | Acara | Penanggung Jawab | Keterangan" },
  { code: "LAPORAN_KEGIATAN", name: "Template Laporan Kegiatan", category: "LAPORAN", content: "1. Pendahuluan\n2. Pelaksanaan Kegiatan\n3. Hasil dan Capaian\n4. Kendala dan Solusi\n5. Realisasi Anggaran\n6. Penutup\nLampiran: Daftar Hadir, Dokumentasi" },
  { code: "SURAT_TUGAS", name: "Template Surat Tugas", category: "SURAT", content: "Kop Surat\nNomor, Lampiran, Perihal\nIsi Penugasan (nama, NIP/NIM, jabatan, tugas, waktu)\nPenutup dan Tanda Tangan" },
];

async function ensureRoles() {
  const existing = await db.select().from(s.roles);
  for (const [index, role] of ROLES.entries()) {
    const found = existing.find((r) => r.code === role.code);
    if (found) continue;
    await db.insert(s.roles).values({ code: role.code, name: role.name, description: role.description, level: index + 1 });
  }
  return db.select().from(s.roles);
}

async function ensureDepartments() {
  const existing = await db.select().from(s.departments);
  for (const d of DEPARTMENTS) {
    if (existing.some((e) => e.code === d.code)) continue;
    await db.insert(s.departments).values(d);
  }
  return db.select().from(s.departments);
}

async function ensureBuildingsAndRooms() {
  const existingBuildings = await db.select().from(s.buildings);
  const existingRooms = await db.select().from(s.rooms);
  const roomIds = new Map<string, string>();

  for (const b of BUILDINGS) {
    let building = existingBuildings.find((x) => x.code === b.code);
    if (!building) {
      const [inserted] = await db
        .insert(s.buildings)
        .values({ code: b.code, name: b.name, address: b.address, description: b.description, sortOrder: b.sortOrder, status: "ACTIVE" })
        .returning();
      building = inserted;
    }
    for (const r of b.rooms) {
      const found = existingRooms.find((x) => x.code === r.code);
      if (found) {
        roomIds.set(r.code, found.id);
        continue;
      }
      const [inserted] = await db
        .insert(s.rooms)
        .values({
          buildingId: building.id,
          code: r.code,
          name: r.name,
          floor: r.floor,
          capacity: r.capacity,
          roomType: r.roomType as string,
          facilities: r.facilities,
          status: "ACTIVE",
          operationalStart: "07:00",
          operationalEnd: "21:00",
          minLeadTimeDays: r.minLeadTimeDays ?? 1,
          maxBookingHours: r.maxBookingHours ?? null,
          requiresLabApproval: r.requiresLabApproval ?? false,
          allowedUserTypes: r.allowedUserTypes ?? [],
          description: `Data awal sementara — kapasitas ${r.capacity} orang, perlu diverifikasi Admin Sarana.`,
        })
        .returning();
      roomIds.set(r.code, inserted.id);
    }
  }
  return roomIds;
}

async function ensureHolidays() {
  const existing = await db.select().from(s.holidays);
  for (const h of holidayList()) {
    if (existing.some((e) => String(e.holidayDate).slice(0, 10) === h.date)) continue;
    await db.insert(s.holidays).values({ holidayDate: h.date, name: h.name, type: h.type });
  }
}

async function ensureSettings() {
  const [existing] = await db.select().from(s.systemSettings).where(eq(s.systemSettings.key, "core"));
  if (existing) return;
  await db.insert(s.systemSettings).values({
    key: "core",
    value: DEFAULT_SETTINGS,
    description: "Konfigurasi inti sistem SIPAK FASILKOM",
  });
}

async function ensureDocumentTemplates() {
  const existing = await db.select().from(s.documentTemplates);
  for (const t of DOCUMENT_TEMPLATES) {
    if (existing.some((e) => e.code === t.code)) continue;
    await db.insert(s.documentTemplates).values(t);
  }
}

type SeedUserInput = {
  email: string;
  fullName: string;
  nipNim: string;
  phone: string;
  userType: "STUDENT" | "LECTURER" | "STAFF";
  departmentCode: string;
  roles: string[];
};

const SEED_USERS: SeedUserInput[] = [
  { email: "superadmin@fasilkom.unej.ac.id", fullName: "Super Administrator SIPAK", nipNim: "197001012000011001", phone: "081234567001", userType: "STAFF", departmentCode: "TIK", roles: ["SUPER_ADMIN", "ADMIN"] },
  { email: "admin@fasilkom.unej.ac.id", fullName: "Admin Tata Usaha FASILKOM", nipNim: "198203052006042002", phone: "081234567002", userType: "STAFF", departmentCode: "AKAD", roles: ["ADMIN"] },
  { email: "sarana@fasilkom.unej.ac.id", fullName: "Admin Sarana dan Prasarana", nipNim: "198511202010011003", phone: "081234567003", userType: "STAFF", departmentCode: "TIK", roles: ["FACILITY_ADMIN"] },
  { email: "kegiatan@fasilkom.unej.ac.id", fullName: "Admin Kegiatan FASILKOM", nipNim: "199002152015042004", phone: "081234567004", userType: "STAFF", departmentCode: "AKAD", roles: ["ACTIVITY_ADMIN"] },
  { email: "pimpinan@fasilkom.unej.ac.id", fullName: "Wakil Dekan I FASILKOM", nipNim: "197508102003121005", phone: "081234567005", userType: "LECTURER", departmentCode: "DEK", roles: ["LEADERSHIP"] },
  { email: "budi.santoso@unej.ac.id", fullName: "Dr. Budi Santoso, M.Kom.", nipNim: "198503102010121001", phone: "081333112233", userType: "LECTURER", departmentCode: "IF", roles: ["LECTURER"] },
  { email: "sri.wahyuni@unej.ac.id", fullName: "Sri Wahyuni, M.Cs.", nipNim: "198812202012122002", phone: "081333112244", userType: "LECTURER", departmentCode: "SI", roles: ["LECTURER"] },
  { email: "e31211234@students.unej.ac.id", fullName: "Ahmad Fauzi", nipNim: "E31211234", phone: "081221113334", userType: "STUDENT", departmentCode: "IF", roles: ["STUDENT"] },
  { email: "e31211235@students.unej.ac.id", fullName: "Citra Ayu Lestari", nipNim: "E31211235", phone: "081221113335", userType: "STUDENT", departmentCode: "SI", roles: ["STUDENT"] },
  { email: "e31211236@students.unej.ac.id", fullName: "Dimas Prakoso", nipNim: "E31211236", phone: "081221113336", userType: "STUDENT", departmentCode: "TI", roles: ["STUDENT"] },
];

async function ensureUsers(allRoles: s.Role[], departments: s.Department[]) {
  const passwordHash = await hashPassword(SEED_PASSWORD);
  const existing = await db.select().from(s.users);
  const ids = new Map<string, string>();

  for (const u of SEED_USERS) {
    const department = departments.find((d) => d.code === u.departmentCode) ?? null;
    let user = existing.find((e) => e.email === u.email);
    if (!user) {
      const [inserted] = await db
        .insert(s.users)
        .values({
          email: u.email,
          passwordHash,
          fullName: u.fullName,
          nipNim: u.nipNim,
          phone: u.phone,
          departmentId: department?.id ?? null,
          userType: u.userType,
          status: "ACTIVE",
          emailVerifiedAt: new Date(),
        })
        .returning();
      user = inserted;
    }
    ids.set(u.email, user.id);

    for (const code of u.roles) {
      const role = allRoles.find((r) => r.code === code);
      if (!role) continue;
      await db
        .insert(s.userRoles)
        .values({ userId: user.id, roleId: role.id })
        .onConflictDoNothing();
    }
  }
  return ids;
}

function writeSampleDocument(folder: string, fileName: string, content: string): { filePath: string; sizeBytes: number } {
  const dir = path.join(storageRoot(), folder.replace(/[^a-zA-Z0-9-_]/g, ""));
  fs.mkdirSync(dir, { recursive: true });
  const absolute = path.join(dir, fileName);
  fs.writeFileSync(absolute, content, "utf8");
  return { filePath: path.relative(process.cwd(), absolute), sizeBytes: Buffer.byteLength(content) };
}

async function nextNumber(year: number): Promise<string> {
  const rows = await db.execute(
    sql`INSERT INTO registration_counters (year, last_number) VALUES (${year}, 1)
        ON CONFLICT (year) DO UPDATE SET last_number = registration_counters.last_number + 1, updated_at = now()
        RETURNING last_number`,
  );
  const list = Array.isArray(rows) ? rows : ((rows as { rows?: unknown[] }).rows ?? []);
  const n = Number((list[0] as { last_number?: number })?.last_number ?? 1);
  return `SIPAK/${year}/${String(n).padStart(5, "0")}`;
}

/** Data contoh pengajuan agar workflow, kalender, dan laporan dapat langsung diuji. */
async function seedSampleRequests(userIds: Map<string, string>, roomIds: Map<string, string>) {
  const [countRow] = await db.select({ total: sql<number>`COUNT(*)::int` }).from(s.requests);
  if (Number(countRow?.total ?? 0) > 0) return;

  const today = todayInJakarta();
  const year = Number(today.slice(0, 4));
  const adminId = userIds.get("admin@fasilkom.unej.ac.id")!;
  const saranaId = userIds.get("sarana@fasilkom.unej.ac.id")!;
  const kegiatanId = userIds.get("kegiatan@fasilkom.unej.ac.id")!;

  type Sample = {
    registrationNumber: string;
    requestType: string;
    userEmail: string;
    status: string;
    activity: Partial<s.Activity> & { name: string; activityType: string };
    dayOffset: number;
    bookings?: { roomCode: string; start: string; end: string; status: string; dayOffset?: number }[];
    budget?: { fundingSource: string; fundStatus: string; estimated: number; requested: number; approved?: number; realized?: number };
    requirements?: { requirementType: string; quantity: number; unit: string; details?: Record<string, unknown>; notes?: string }[];
    documents?: { documentType: string; title: string; content: string }[];
    committee?: { name: string; members: { name: string; position: string }[] };
    tasks?: { title: string; taskType: string; assigneeId: string; dueOffset: number }[];
    approvals?: { stage: string; action: string; statusBefore: string; statusAfter: string; actorId: string; notes?: string }[];
    revisionNote?: string;
    rejectReason?: string;
    exceptionReason?: string;
  };

  const samples: Sample[] = [
    {
      registrationNumber: await nextNumber(year),
      requestType: "EVENT_AND_ROOM",
      userEmail: "e31211234@students.unej.ac.id",
      status: "APPROVED",
      dayOffset: 9,
      activity: {
        name: "Seminar Nasional Kecerdasan Buatan untuk Pendidikan",
        activityType: "SEMINAR",
        organizer: "Himpunan Mahasiswa Informatika FASILKOM UNEJ",
        description: "Seminar nasional membahas pemanfaatan kecerdasan buatan pada pembelajaran perguruan tinggi.",
        objectives: "Meningkatkan literasi AI mahasiswa dan dosen FASILKOM UNEJ.",
        targetParticipants: "Mahasiswa, dosen, dan masyarakat umum",
        participantCount: 60,
        speakerName: "Prof. Dr. Ir. Andi Wijaya, M.Sc.",
        speakerInstitution: "Institut Teknologi Bandung",
        speakerStatus: "CONFIRMED",
        speakerHonorarium: "3500000",
        picName: "Ahmad Fauzi",
        picPhone: "081221113334",
      },
      bookings: [{ roomCode: "GB-AUDITORIUM", start: "08:00", end: "12:00", status: "APPROVED" }],
      budget: { fundingSource: "DIPA FAKULTAS", fundStatus: "APPROVED", estimated: 17500000, requested: 15000000, approved: 15000000 },
      requirements: [
        { requirementType: "KONSUMSI", quantity: 70, unit: "box", details: { jenisKonsumsi: "Snack dan makan siang", waktuKonsumsi: "10:00 dan 12:00", jumlahPeserta: 60 }, notes: "Termasuk 10 porsi panitia" },
        { requirementType: "PUBLIKASI", quantity: 1, unit: "paket", details: { kanal: "Media sosial fakultas dan spanduk" } },
        { requirementType: "DOKUMENTASI", quantity: 1, unit: "tim", notes: "Dokumentasi foto dan video" },
      ],
      documents: [
        { documentType: "PROPOSAL", title: "Proposal Seminar Nasional AI", content: "PROPOSAL KEGIATAN\n\nNama Kegiatan: Seminar Nasional Kecerdasan Buatan untuk Pendidikan\nPenyelenggara: HMIF FASILKOM UNEJ\nTempat: Auditorium Gedung Baru\n\nLatar Belakang, tujuan, sasaran peserta, susunan panitia, dan rencana anggaran biaya terlampir pada dokumen ini." },
        { documentType: "TOR", title: "TOR Seminar Nasional AI", content: "TERM OF REFERENCE\n\n1. Latar Belakang\n2. Tujuan\n3. Narasumber: Prof. Dr. Ir. Andi Wijaya, M.Sc. (ITB) — sudah konfirmasi\n4. Waktu dan Tempat\n5. Rencana Anggaran Biaya" },
      ],
      committee: { name: "Panitia Seminar Nasional AI 2026", members: [{ name: "Ahmad Fauzi", position: "Ketua Panitia" }, { name: "Citra Ayu Lestari", position: "Sekretaris" }, { name: "Dimas Prakoso", position: "Seksi Acara" }] },
      tasks: [
        { title: "Menyiapkan daftar hadir peserta seminar", taskType: "MENYIAPKAN_DAFTAR_HADIR", assigneeId: kegiatanId, dueOffset: 6 },
        { title: "Membuat surat tugas panitia", taskType: "MEMBUAT_SURAT_TUGAS", assigneeId: adminId, dueOffset: 5 },
      ],
      approvals: [
        { stage: "PENGAJUAN", action: "SUBMIT", statusBefore: "DRAFT", statusAfter: "SUBMITTED", actorId: "self", notes: "Pengajuan dikirim melalui SIPAK" },
        { stage: "VERIFY", action: "VERIFY", statusBefore: "SUBMITTED", statusAfter: "VERIFIED", actorId: adminId, notes: "Dokumen proposal dan TOR lengkap, jadwal sesuai." },
        { stage: "RUANGAN", action: "APPROVE_BOOKING", statusBefore: "VERIFIED", statusAfter: "VERIFIED", actorId: saranaId, notes: "Auditorium tersedia, kapasitas mencukupi." },
        { stage: "APPROVE", action: "APPROVE", statusBefore: "VERIFIED", statusAfter: "APPROVED", actorId: adminId, notes: "Anggaran disetujui sebesar Rp 15.000.000 dari DIPA Fakultas." },
      ],
    },
    {
      registrationNumber: await nextNumber(year),
      requestType: "ROOM_ONLY",
      userEmail: "budi.santoso@unej.ac.id",
      status: "SUBMITTED",
      dayOffset: 3,
      activity: { name: "Rapat Tim Riset Data Mining", activityType: "RAPAT" },
      bookings: [{ roomCode: "GB-CWS", start: "13:00", end: "15:00", status: "PENDING" }],
      approvals: [{ stage: "PENGAJUAN", action: "SUBMIT", statusBefore: "DRAFT", statusAfter: "SUBMITTED", actorId: "self" }],
    },
    {
      registrationNumber: await nextNumber(year),
      requestType: "EVENT_ONLY",
      userEmail: "e31211235@students.unej.ac.id",
      status: "REVISION_REQUIRED",
      dayOffset: 16,
      activity: {
        name: "Pelatihan Git dan GitHub untuk Mahasiswa Baru",
        activityType: "PELATIHAN",
        organizer: "UKM FASILKOM Developer Club",
        description: "Pelatihan dasar version control system menggunakan Git dan GitHub.",
        objectives: "Mahasiswa mampu berkolaborasi menggunakan repository Git.",
        targetParticipants: "Mahasiswa baru FASILKOM",
        participantCount: 40,
        speakerStatus: "NOT_REQUIRED",
        picName: "Citra Ayu Lestari",
      },
      budget: { fundingSource: "MANDIRI / SWADAYA", fundStatus: "WAITING_CONFIRMATION", estimated: 3500000, requested: 3500000 },
      requirements: [{ requirementType: "KONSUMSI", quantity: 45, unit: "box", details: { jenisKonsumsi: "Snack", waktuKonsumsi: "09:30", jumlahPeserta: 40 } }],
      revisionNote: "Mohon lengkapi TOR kegiatan dan rincian anggaran konsumsi per komponen. Cantumkan juga susunan panitia lengkap.",
      approvals: [
        { stage: "PENGAJUAN", action: "SUBMIT", statusBefore: "DRAFT", statusAfter: "SUBMITTED", actorId: "self" },
        { stage: "REVISION", action: "REVISION", statusBefore: "ADMIN_REVIEW", statusAfter: "REVISION_REQUIRED", actorId: adminId, notes: "Dokumen TOR belum dilampirkan." },
      ],
    },
    {
      registrationNumber: await nextNumber(year),
      requestType: "EVENT_AND_ROOM",
      userEmail: "sri.wahyuni@unej.ac.id",
      status: "CLOSED",
      dayOffset: -20,
      activity: {
        name: "Kuliah Umum Keamanan Siber dan Privasi Data",
        activityType: "KULIAH_UMUM",
        organizer: "Program Studi Sistem Informasi",
        description: "Kuliah umum bersama praktisi keamanan siber industri.",
        objectives: "Memperluas wawasan mahasiswa mengenai praktik keamanan siber.",
        targetParticipants: "Mahasiswa Sistem Informasi dan Informatika",
        participantCount: 55,
        speakerName: "Rahmat Hidayat, S.T., M.T.",
        speakerInstitution: "PT Telekomunikasi Indonesia",
        speakerStatus: "CONFIRMED",
        picName: "Sri Wahyuni, M.Cs.",
        status: "FINISHED",
      },
      bookings: [{ roomCode: "GB-BOOTCAMP", start: "09:00", end: "11:30", status: "APPROVED" }],
      budget: { fundingSource: "RKAT PROGRAM STUDI", fundStatus: "APPROVED", estimated: 6000000, requested: 5500000, approved: 5500000, realized: 5250000 },
      requirements: [
        { requirementType: "KONSUMSI", quantity: 60, unit: "box", details: { jenisKonsumsi: "Snack", waktuKonsumsi: "09:00", jumlahPeserta: 55 } },
        { requirementType: "TRANSPORTASI", quantity: 2, unit: "kendaraan", details: { jumlahOrang: 2, tujuan: "Bandara Juanda - Kampus UNEJ", jenisTransportasi: "Mobil dinas" } },
      ],
      documents: [{ documentType: "LAPORAN_KEGIATAN", title: "Laporan Kuliah Umum Keamanan Siber", content: "LAPORAN KEGIATAN\n\nKegiatan terlaksana sesuai jadwal. Peserta hadir 52 orang dari 55 pendaftar. Realisasi anggaran Rp 5.250.000.\n\nKendala: tidak ada.\nRekomendasi: diadakan kembali pada semester berikutnya." }],
      approvals: [
        { stage: "PENGAJUAN", action: "SUBMIT", statusBefore: "DRAFT", statusAfter: "SUBMITTED", actorId: "self" },
        { stage: "VERIFY", action: "VERIFY", statusBefore: "SUBMITTED", statusAfter: "VERIFIED", actorId: adminId },
        { stage: "APPROVE", action: "APPROVE", statusBefore: "VERIFIED", statusAfter: "APPROVED", actorId: adminId },
        { stage: "LAPORAN", action: "CLOSE", statusBefore: "COMPLETED", statusAfter: "CLOSED", actorId: kegiatanId, notes: "Laporan lengkap dan sesuai realisasi." },
      ],
    },
    {
      registrationNumber: "",
      requestType: "EVENT_AND_ROOM",
      userEmail: "e31211236@students.unej.ac.id",
      status: "DRAFT",
      dayOffset: 30,
      activity: {
        name: "Workshop UI/UX Dasar untuk Pemula",
        activityType: "WORKSHOP",
        organizer: "HMIF FASILKOM UNEJ",
        description: "Workshop pengenalan dasar perancangan antarmuka pengguna.",
        objectives: "Peserta mampu membuat wireframe dan prototype sederhana.",
        targetParticipants: "Mahasiswa semester 1-3",
        participantCount: 30,
        speakerStatus: "TENTATIVE",
        speakerName: "Praktisi UX Studio Jember",
        picName: "Dimas Prakoso",
      },
      bookings: [{ roomCode: "GL-KOMDAS", start: "09:00", end: "12:00", status: "PENDING" }],
      budget: { fundingSource: "SPONSOR", fundStatus: "UNKNOWN", estimated: 4000000, requested: 4000000 },
      requirements: [{ requirementType: "PERALATAN", quantity: 25, unit: "unit", details: { jenis: "PC Laboratorium Komputasi Dasar" } }],
    },
    {
      registrationNumber: await nextNumber(year),
      requestType: "EVENT_AND_ROOM",
      userEmail: "e31211234@students.unej.ac.id",
      status: "REJECTED",
      dayOffset: 5,
      activity: {
        name: "Turnamen E-Sport Antar Program Studi",
        activityType: "KOMPETISI",
        organizer: "UKM E-Sport FASILKOM",
        description: "Turnamen e-sport internal antar program studi.",
        objectives: "Mempererat silaturahmi mahasiswa melalui kompetisi.",
        targetParticipants: "Mahasiswa FASILKOM",
        participantCount: 60,
        speakerStatus: "NOT_REQUIRED",
      },
      bookings: [{ roomCode: "GB-AUDITORIUM", start: "18:00", end: "22:00", status: "REJECTED" }],
      rejectReason: "Kegiatan melampaui jam operasional Auditorium (maksimal 21.00) dan belum ada persetujuan pembina UKM. Silakan ajukan ulang dengan jadwal sesuai aturan.",
      approvals: [
        { stage: "PENGAJUAN", action: "SUBMIT", statusBefore: "DRAFT", statusAfter: "SUBMITTED", actorId: "self" },
        { stage: "REJECT", action: "REJECT", statusBefore: "ADMIN_REVIEW", statusAfter: "REJECTED", actorId: adminId, notes: "Jadwal di luar jam operasional sarana." },
      ],
      exceptionReason: "Kegiatan mendesak karena merupakan agenda penutupan bulan bahasa.",
    },
    {
      registrationNumber: await nextNumber(year),
      requestType: "EVENT_AND_ROOM",
      userEmail: "budi.santoso@unej.ac.id",
      status: "WAITING_BUDGET",
      dayOffset: 7,
      activity: {
        name: "Rapat Koordinasi Penyusunan Kurikulum OBE",
        activityType: "RAPAT",
        organizer: "Program Studi Informatika",
        description: "Rapat koordinasi penyusunan kurikulum berbasis Outcome Based Education.",
        objectives: "Menyepakati struktur kurikulum OBE tahun ajaran berikutnya.",
        targetParticipants: "Dosen Program Studi Informatika",
        participantCount: 10,
        speakerStatus: "NOT_REQUIRED",
        picName: "Dr. Budi Santoso, M.Kom.",
      },
      bookings: [{ roomCode: "GB-DCHUB", start: "09:00", end: "11:00", status: "APPROVED" }],
      budget: { fundingSource: "RKAT PROGRAM STUDI", fundStatus: "NOT_AVAILABLE", estimated: 1500000, requested: 1500000 },
      requirements: [{ requirementType: "KONSUMSI", quantity: 12, unit: "box", details: { jenisKonsumsi: "Snack", waktuKonsumsi: "09:30", jumlahPeserta: 10 } }],
      approvals: [
        { stage: "PENGAJUAN", action: "SUBMIT", statusBefore: "DRAFT", statusAfter: "SUBMITTED", actorId: "self" },
        { stage: "VERIFY", action: "VERIFY", statusBefore: "SUBMITTED", statusAfter: "VERIFIED", actorId: adminId },
        { stage: "ANGGARAN", action: "WAITING_BUDGET", statusBefore: "VERIFIED", statusAfter: "WAITING_BUDGET", actorId: adminId, notes: "Menunggu konfirmasi ketersediaan dana RKAT prodi." },
      ],
    },
  ];

  for (const sample of samples) {
    const userId = userIds.get(sample.userEmail);
    if (!userId) continue;
    const [userRow] = await db.select().from(s.users).where(eq(s.users.id, userId)).limit(1);
    const activityDate = addDaysToDate(today, sample.dayOffset);
    const isDraft = sample.status === "DRAFT";

    const [request] = await db
      .insert(s.requests)
      .values({
        registrationNumber: sample.registrationNumber || null,
        requestType: sample.requestType,
        userId,
        departmentId: userRow.departmentId,
        status: sample.status,
        proposerName: userRow.fullName,
        proposerNipNim: userRow.nipNim,
        proposerEmail: userRow.email,
        proposerPhone: userRow.phone,
        programStudi: "Program Studi " + (userRow.userType === "STUDENT" ? "Informatika" : "Informatika"),
        unitOrganization: sample.activity.organizer ?? null,
        responsibleName: sample.activity.picName ?? userRow.fullName,
        responsibleContact: userRow.phone,
        revisionNote: sample.revisionNote ?? null,
        rejectReason: sample.rejectReason ?? null,
        exceptionReason: sample.exceptionReason ?? null,
        submittedAt: isDraft ? null : new Date(),
        approvedAt: ["APPROVED", "CLOSED", "READY"].includes(sample.status) ? new Date() : null,
        rejectedAt: sample.status === "REJECTED" ? new Date() : null,
        closedAt: sample.status === "CLOSED" ? new Date() : null,
        completedAt: sample.status === "CLOSED" ? new Date() : null,
      })
      .returning();

    await db.insert(s.activities).values({
      requestId: request.id,
      name: sample.activity.name,
      activityType: sample.activity.activityType,
      organizer: sample.activity.organizer ?? null,
      description: sample.activity.description ?? null,
      objectives: sample.activity.objectives ?? null,
      targetParticipants: sample.activity.targetParticipants ?? null,
      participantCount: sample.activity.participantCount ?? 0,
      speakerName: sample.activity.speakerName ?? null,
      speakerInstitution: sample.activity.speakerInstitution ?? null,
      speakerStatus: sample.activity.speakerStatus ?? "NOT_REQUIRED",
      speakerHonorarium: String(sample.activity.speakerHonorarium ?? "0"),
      picName: sample.activity.picName ?? null,
      picPhone: sample.activity.picPhone ?? null,
      startDate: activityDate,
      endDate: activityDate,
      startTime: sample.bookings?.[0]?.start ?? "08:00",
      endTime: sample.bookings?.[0]?.end ?? "10:00",
      status: sample.activity.status ?? "PLANNED",
    });

    if (sample.budget) {
      await db.insert(s.budgets).values({
        requestId: request.id,
        fundingSource: sample.budget.fundingSource,
        fundStatus: sample.budget.fundStatus,
        estimatedAmount: String(sample.budget.estimated),
        requestedAmount: String(sample.budget.requested),
        approvedAmount: String(sample.budget.approved ?? 0),
        realizedAmount: String(sample.budget.realized ?? 0),
        updatedById: adminId,
      });
    }

    for (const b of sample.bookings ?? []) {
      const roomId = roomIds.get(b.roomCode);
      if (!roomId) continue;
      const bDate = addDaysToDate(today, b.dayOffset ?? sample.dayOffset);
      await db.insert(s.roomBookings).values({
        requestId: request.id,
        roomId,
        bookingDate: bDate,
        startTime: b.start,
        endTime: b.end,
        startsAt: jakartaToUtc(bDate, b.start),
        endsAt: jakartaToUtc(bDate, b.end),
        purpose: sample.activity.name,
        participantCount: sample.activity.participantCount ?? 0,
        status: b.status,
        approvedById: b.status === "APPROVED" ? saranaId : null,
        approvedAt: b.status === "APPROVED" ? new Date() : null,
        rejectionReason: b.status === "REJECTED" ? sample.rejectReason ?? null : null,
      });
    }

    for (const r of sample.requirements ?? []) {
      await db.insert(s.activityRequirements).values({
        requestId: request.id,
        requirementType: r.requirementType,
        quantity: r.quantity,
        unit: r.unit,
        details: r.details ?? null,
        notes: r.notes ?? null,
        status: sample.status === "CLOSED" ? "FULFILLED" : "PENDING",
      });
    }

    for (const d of sample.documents ?? []) {
      const stored = writeSampleDocument(request.id, `${d.documentType.toLowerCase()}-v1.txt`, d.content);
      await db.insert(s.documents).values({
        requestId: request.id,
        uploadedById: userId,
        documentType: d.documentType,
        title: d.title,
        fileName: `${d.title}.txt`,
        filePath: stored.filePath,
        mimeType: "text/plain",
        sizeBytes: stored.sizeBytes,
        version: 1,
        isCurrent: true,
      });
    }

    if (sample.committee) {
      const [committee] = await db
        .insert(s.committees)
        .values({ requestId: request.id, name: sample.committee.name, createdById: adminId })
        .returning();
      for (const m of sample.committee.members) {
        await db.insert(s.committeeMembers).values({
          committeeId: committee.id,
          name: m.name,
          position: m.position,
          userId: null,
        });
      }
    }

    for (const t of sample.tasks ?? []) {
      await db.insert(s.internalTasks).values({
        requestId: request.id,
        title: t.title,
        taskType: t.taskType,
        assigneeId: t.assigneeId,
        createdById: adminId,
        dueDate: new Date(`${addDaysToDate(today, t.dueOffset)}T15:00:00+07:00`),
        priority: "NORMAL",
        status: "PENDING",
        description: `Tugas pendukung kegiatan ${sample.activity.name}`,
      });
    }

    for (const a of sample.approvals ?? []) {
      await db.insert(s.approvals).values({
        requestId: request.id,
        stage: a.stage,
        action: a.action,
        statusBefore: a.statusBefore,
        statusAfter: a.statusAfter,
        actorId: a.actorId === "self" ? userId : a.actorId,
        actorName: a.actorId === "self" ? userRow.fullName : undefined,
        notes: a.notes ?? null,
      });
    }

    if (!isDraft) {
      await db.insert(s.notifications).values({
        userId,
        requestId: request.id,
        type: `REQUEST_${sample.status}`,
        title: `Status pengajuan: ${sample.status}`,
        message: `${sample.activity.name} — ${sample.registrationNumber || "draft"}`,
        linkUrl: `/requests/${request.id}`,
      });
    }
  }

  await db.insert(s.activityLogs).values({
    actorId: adminId,
    actorName: "Admin Tata Usaha FASILKOM",
    action: "system.seed",
    entityType: "system",
    description: "Data contoh SIPAK FASILKOM dimuat saat inisialisasi sistem",
  });
}

/** Menjalankan seed idempotent. Aman dipanggil berulang. */
export async function runSeed(): Promise<{ seeded: boolean; users: number }> {
  const allRoles = await ensureRoles();
  const departments = await ensureDepartments();
  const roomIds = await ensureBuildingsAndRooms();
  await ensureHolidays();
  await ensureSettings();
  await ensureDocumentTemplates();
  const userIds = await ensureUsers(allRoles, departments);
  await seedSampleRequests(userIds, roomIds);
  return { seeded: true, users: userIds.size };
}
