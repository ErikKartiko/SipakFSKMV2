import { z } from "zod";

/* ------------------------------- Autentikasi ------------------------------ */

export const loginSchema = z.object({
  email: z.string().trim().min(3, "Email wajib diisi").max(160),
  password: z.string().min(1, "Kata sandi wajib diisi").max(200),
});

export const registerSchema = z.object({
  fullName: z.string().trim().min(3, "Nama lengkap minimal 3 karakter").max(120),
  email: z.string().trim().email("Format email tidak valid").toLowerCase().max(160),
  password: z.string().min(8, "Kata sandi minimal 8 karakter").max(200),
  nipNim: z.string().trim().max(40).optional().or(z.literal("")),
  phone: z.string().trim().max(30).optional().or(z.literal("")),
  userType: z.enum(["STUDENT", "LECTURER", "STAFF"]),
  departmentCode: z.string().trim().max(40).optional().or(z.literal("")),
});

export const forgotPasswordSchema = z.object({
  email: z.string().trim().email("Format email tidak valid").toLowerCase(),
});

export const resetPasswordSchema = z.object({
  token: z.string().min(10, "Token tidak valid"),
  password: z.string().min(8, "Kata sandi minimal 8 karakter").max(200),
});

export const changePasswordSchema = z.object({
  currentPassword: z.string().min(1, "Kata sandi lama wajib diisi"),
  newPassword: z.string().min(8, "Kata sandi baru minimal 8 karakter").max(200),
});

export const profileSchema = z.object({
  fullName: z.string().trim().min(3).max(120),
  phone: z.string().trim().max(30).nullable().optional(),
  nipNim: z.string().trim().max(40).nullable().optional(),
  departmentId: z.string().uuid().nullable().optional(),
});

/* --------------------------------- Master -------------------------------- */

export const buildingSchema = z.object({
  code: z.string().trim().min(2).max(30),
  name: z.string().trim().min(3).max(120),
  address: z.string().trim().max(255).nullable().optional(),
  description: z.string().trim().max(1000).nullable().optional(),
  status: z.enum(["ACTIVE", "INACTIVE"]).default("ACTIVE"),
  sortOrder: z.coerce.number().int().min(0).max(999).default(0),
});

export const roomSchema = z.object({
  buildingId: z.string().uuid("Gedung wajib dipilih"),
  code: z.string().trim().min(2).max(40),
  name: z.string().trim().min(3).max(120),
  floor: z.coerce.number().int().min(-5).max(50).default(1),
  capacity: z.coerce.number().int().min(0).max(5000).default(0),
  roomType: z
    .enum(["CLASSROOM", "LABORATORY", "AUDITORIUM", "MEETING", "OFFICE", "SPECIAL", "OTHER"])
    .default("OTHER"),
  photoUrl: z.string().trim().max(500).nullable().optional(),
  facilities: z.array(z.string().trim().min(1).max(60)).max(30).default([]),
  status: z.enum(["ACTIVE", "INACTIVE", "MAINTENANCE"]).default("ACTIVE"),
  operationalStart: z.string().regex(/^\d{2}:\d{2}$/, "Format jam HH:mm").default("07:00"),
  operationalEnd: z.string().regex(/^\d{2}:\d{2}$/, "Format jam HH:mm").default("21:00"),
  minLeadTimeDays: z.coerce.number().int().min(0).max(60).default(1),
  maxBookingHours: z.coerce.number().int().min(0).max(72).nullable().optional(),
  requiresLabApproval: z.boolean().default(false),
  allowedUserTypes: z.array(z.enum(["STUDENT", "LECTURER", "STAFF"])).default([]),
  description: z.string().trim().max(1000).nullable().optional(),
});

export const blackoutSchema = z.object({
  roomId: z.string().uuid().nullable().optional(),
  blackoutDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Format tanggal YYYY-MM-DD"),
  startTime: z.string().regex(/^\d{2}:\d{2}$/).default("00:00"),
  endTime: z.string().regex(/^\d{2}:\d{2}$/).default("23:59"),
  reason: z.string().trim().min(3, "Alasan pemblokiran wajib diisi").max(500),
});

export const roomRuleSchema = z.object({
  roomId: z.string().uuid().nullable().optional(),
  buildingId: z.string().uuid().nullable().optional(),
  ruleKey: z.string().trim().min(2).max(60),
  ruleValue: z.unknown().optional(),
  description: z.string().trim().max(500).nullable().optional(),
  isActive: z.boolean().default(true),
});

export const holidaySchema = z.object({
  holidayDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  name: z.string().trim().min(2).max(160),
  type: z.enum(["NATIONAL", "FAKULTAS", "CUTI_BERSAMA"]).default("NATIONAL"),
});

/* -------------------------------- Pengguna -------------------------------- */

export const userCreateSchema = z.object({
  email: z.string().trim().email().toLowerCase(),
  password: z.string().min(8).max(200),
  fullName: z.string().trim().min(3).max(120),
  nipNim: z.string().trim().max(40).nullable().optional(),
  phone: z.string().trim().max(30).nullable().optional(),
  departmentId: z.string().uuid().nullable().optional(),
  userType: z.enum(["STUDENT", "LECTURER", "STAFF"]).default("STUDENT"),
  roles: z.array(z.string().trim().min(2).max(40)).min(1, "Minimal satu role"),
});

export const userUpdateSchema = z.object({
  fullName: z.string().trim().min(3).max(120).optional(),
  nipNim: z.string().trim().max(40).nullable().optional(),
  phone: z.string().trim().max(30).nullable().optional(),
  departmentId: z.string().uuid().nullable().optional(),
  userType: z.enum(["STUDENT", "LECTURER", "STAFF"]).optional(),
  status: z.enum(["ACTIVE", "INACTIVE", "PENDING"]).optional(),
  password: z.string().min(8).max(200).optional(),
  emailVerified: z.boolean().optional(),
});

export const userRolesSchema = z.object({
  roles: z.array(z.string().trim().min(2).max(40)).min(1),
});

/* -------------------------------- Pengajuan -------------------------------- */

export const proposerSchema = z.object({
  proposerName: z.string().trim().min(3, "Nama pengusul wajib diisi").max(120),
  proposerNipNim: z.string().trim().max(40).optional().or(z.literal("")),
  proposerEmail: z.string().trim().email("Email pengusul tidak valid").max(160),
  proposerPhone: z.string().trim().max(30).optional().or(z.literal("")),
  programStudi: z.string().trim().max(120).optional().or(z.literal("")),
  unitOrganization: z.string().trim().max(160).optional().or(z.literal("")),
  responsibleName: z.string().trim().max(120).optional().or(z.literal("")),
  responsibleContact: z.string().trim().max(60).optional().or(z.literal("")),
});

export const activitySchema = z.object({
  name: z.string().trim().min(4, "Nama kegiatan wajib diisi").max(200),
  activityType: z.string().trim().min(2).max(40),
  organizer: z.string().trim().max(160).optional().or(z.literal("")),
  description: z.string().trim().max(4000).optional().or(z.literal("")),
  objectives: z.string().trim().max(2000).optional().or(z.literal("")),
  targetParticipants: z.string().trim().max(300).optional().or(z.literal("")),
  participantCount: z.coerce.number().int().min(0).max(20000).default(0),
  speakerName: z.string().trim().max(160).optional().or(z.literal("")),
  speakerInstitution: z.string().trim().max(160).optional().or(z.literal("")),
  speakerStatus: z
    .enum(["CONFIRMED", "TENTATIVE", "NOT_YET", "NOT_REQUIRED"])
    .default("NOT_REQUIRED"),
  speakerHonorarium: z.coerce.number().min(0).max(1_000_000_000).default(0),
  notes: z.string().trim().max(2000).optional().or(z.literal("")),
  picName: z.string().trim().max(120).optional().or(z.literal("")),
  picPhone: z.string().trim().max(40).optional().or(z.literal("")),
});

export const scheduleSchema = z.object({
  startDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Tanggal kegiatan wajib diisi"),
  endDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional().or(z.literal("")),
  startTime: z.string().regex(/^\d{2}:\d{2}$/, "Jam mulai wajib diisi"),
  endTime: z.string().regex(/^\d{2}:\d{2}$/, "Jam selesai wajib diisi"),
  prepDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional().or(z.literal("")),
  facilityDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional().or(z.literal("")),
  facilityStart: z.string().regex(/^\d{2}:\d{2}$/).optional().or(z.literal("")),
  facilityEnd: z.string().regex(/^\d{2}:\d{2}$/).optional().or(z.literal("")),
  scheduleNotes: z.string().trim().max(1000).optional().or(z.literal("")),
});

export const bookingInputSchema = z.object({
  roomId: z.string().uuid("Ruangan wajib dipilih"),
  bookingDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  startTime: z.string().regex(/^\d{2}:\d{2}$/),
  endTime: z.string().regex(/^\d{2}:\d{2}$/),
  participantCount: z.coerce.number().int().min(0).max(20000).default(0),
  purpose: z.string().trim().max(500).optional().or(z.literal("")),
  facilitiesNeeded: z.array(z.string().trim().min(1).max(60)).max(20).default([]),
  notes: z.string().trim().max(500).optional().or(z.literal("")),
});

export const budgetSchema = z.object({
  fundingSource: z.string().trim().max(120).optional().or(z.literal("")),
  fundStatus: z
    .enum(["UNKNOWN", "AVAILABLE", "NOT_AVAILABLE", "WAITING_CONFIRMATION", "APPROVED"])
    .default("UNKNOWN"),
  estimatedAmount: z.coerce.number().min(0).max(100_000_000_000).default(0),
  requestedAmount: z.coerce.number().min(0).max(100_000_000_000).default(0),
  approvedAmount: z.coerce.number().min(0).max(100_000_000_000).optional(),
  realizedAmount: z.coerce.number().min(0).max(100_000_000_000).optional(),
  notes: z.string().trim().max(2000).optional().or(z.literal("")),
});

export const requirementInputSchema = z.object({
  requirementType: z.string().trim().min(2).max(40),
  quantity: z.coerce.number().int().min(0).max(100000).default(1),
  unit: z.string().trim().max(40).optional().or(z.literal("")),
  details: z.record(z.unknown()).optional(),
  notes: z.string().trim().max(1000).optional().or(z.literal("")),
});

export const requestPayloadSchema = z.object({
  requestType: z.enum(["EVENT_ONLY", "ROOM_ONLY", "EVENT_AND_ROOM"]),
  proposer: proposerSchema,
  activity: activitySchema.optional().nullable(),
  schedule: scheduleSchema.optional().nullable(),
  bookings: z.array(bookingInputSchema).max(20).default([]),
  budget: budgetSchema.optional().nullable(),
  requirements: z.array(requirementInputSchema).max(40).default([]),
  exceptionReason: z.string().trim().max(1000).optional().or(z.literal("")),
});

export const requestSubmitSchema = z.object({
  exceptionReason: z.string().trim().max(1000).optional().or(z.literal("")),
  force: z.boolean().optional(),
});

export const adminActionSchema = z.object({
  notes: z.string().trim().max(2000).optional().or(z.literal("")),
  status: z.string().trim().max(40).optional(),
  approvedAmount: z.coerce.number().min(0).max(100_000_000_000).optional(),
  fundStatus: z
    .enum(["UNKNOWN", "AVAILABLE", "NOT_AVAILABLE", "WAITING_CONFIRMATION", "APPROVED"])
    .optional(),
  bookingId: z.string().uuid().optional(),
  approved: z.boolean().optional(),
});

export const commentSchema = z.object({
  body: z.string().trim().min(2, "Komentar minimal 2 karakter").max(2000),
  isInternal: z.boolean().default(false),
});

export const taskSchema = z.object({
  requestId: z.string().uuid().nullable().optional(),
  title: z.string().trim().min(3).max(200),
  taskType: z.string().trim().max(60).default("LAINNYA"),
  description: z.string().trim().max(2000).optional().or(z.literal("")),
  assigneeId: z.string().uuid().nullable().optional(),
  dueDate: z.string().max(40).nullable().optional(),
  priority: z.enum(["RENDAH", "NORMAL", "TINGGI", "MENDESAK"]).default("NORMAL"),
  status: z.enum(["PENDING", "IN_PROGRESS", "COMPLETED", "CANCELLED"]).optional(),
  notes: z.string().trim().max(1000).optional().or(z.literal("")),
});

export const committeeSchema = z.object({
  requestId: z.string().uuid(),
  name: z.string().trim().min(3).max(160),
  description: z.string().trim().max(1000).optional().or(z.literal("")),
  members: z
    .array(
      z.object({
        name: z.string().trim().min(2).max(120),
        nipNim: z.string().trim().max(40).optional().or(z.literal("")),
        position: z.string().trim().max(80).optional().or(z.literal("")),
        email: z.string().trim().max(160).optional().or(z.literal("")),
        phone: z.string().trim().max(40).optional().or(z.literal("")),
        userId: z.string().uuid().nullable().optional(),
      }),
    )
    .max(60)
    .default([]),
});

export const documentMetaSchema = z.object({
  documentType: z.string().trim().min(2).max(60),
  title: z.string().trim().min(2).max(200),
  note: z.string().trim().max(500).optional().or(z.literal("")),
});

export const settingsSchema = z.object({
  leadTimeTorDays: z.coerce.number().int().min(0).max(60).optional(),
  leadTimeMeetingDays: z.coerce.number().int().min(0).max(60).optional(),
  leadTimeDefaultDays: z.coerce.number().int().min(0).max(60).optional(),
  enforceLeadTime: z.boolean().optional(),
  enforceRoomCapacity: z.boolean().optional(),
  requireActivityDocument: z.boolean().optional(),
  requireWeekendCommittee: z.boolean().optional(),
  requirePicForWeekdayActivity: z.boolean().optional(),
  allowedEmailDomains: z.array(z.string().trim().min(2).max(80)).optional(),
  allowSelfRegistration: z.boolean().optional(),
  requireEmailVerification: z.boolean().optional(),
  defaultOperationalStart: z.string().regex(/^\d{2}:\d{2}$/).optional(),
  defaultOperationalEnd: z.string().regex(/^\d{2}:\d{2}$/).optional(),
  maxUploadSizeMb: z.coerce.number().int().min(1).max(100).optional(),
  institutionName: z.string().trim().max(160).optional(),
  facultyName: z.string().trim().max(160).optional(),
});

export const availabilityQuerySchema = z.object({
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  startTime: z.string().regex(/^\d{2}:\d{2}$/).optional(),
  endTime: z.string().regex(/^\d{2}:\d{2}$/).optional(),
  buildingId: z.string().uuid().optional(),
  minCapacity: z.coerce.number().int().min(0).max(20000).optional(),
});

export const reportQuerySchema = z.object({
  from: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  to: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  year: z.coerce.number().int().min(2000).max(2100).optional(),
  month: z.coerce.number().int().min(1).max(12).optional(),
  activityType: z.string().optional(),
  departmentId: z.string().uuid().optional(),
  proposerId: z.string().uuid().optional(),
  roomId: z.string().uuid().optional(),
  buildingId: z.string().uuid().optional(),
  status: z.string().optional(),
  fundingSource: z.string().optional(),
  requestType: z.string().optional(),
});
