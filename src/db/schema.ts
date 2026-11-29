import { sql } from "drizzle-orm";
import {
  boolean,
  check,
  date,
  index,
  integer,
  jsonb,
  numeric,
  pgTable,
  text,
  time,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";

/* ------------------------------------------------------------------ */
/* Master data                                                         */
/* ------------------------------------------------------------------ */

export const departments = pgTable(
  "departments",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    code: text("code").notNull(),
    name: text("name").notNull(),
    type: text("type").notNull().default("PRODI"), // PRODI | UNIT
    headName: text("head_name"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex("departments_code_idx").on(t.code),
    check("departments_type_check", sql`${t.type} IN ('PRODI','UNIT')`),
  ],
);

export const users = pgTable(
  "users",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    email: text("email").notNull(),
    passwordHash: text("password_hash").notNull(),
    fullName: text("full_name").notNull(),
    nipNim: text("nip_nim"),
    phone: text("phone"),
    departmentId: uuid("department_id").references(() => departments.id, {
      onDelete: "set null",
    }),
    userType: text("user_type").notNull().default("STUDENT"), // STUDENT | LECTURER | STAFF
    status: text("status").notNull().default("ACTIVE"), // ACTIVE | INACTIVE | PENDING
    emailVerifiedAt: timestamp("email_verified_at", { withTimezone: true }),
    mustChangePassword: boolean("must_change_password").notNull().default(false),
    avatarUrl: text("avatar_url"),
    lastLoginAt: timestamp("last_login_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex("users_email_idx").on(t.email),
    index("users_department_idx").on(t.departmentId),
    index("users_status_idx").on(t.status),
    check("users_status_check", sql`${t.status} IN ('ACTIVE','INACTIVE','PENDING')`),
  ],
);

export const roles = pgTable(
  "roles",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    code: text("code").notNull(),
    name: text("name").notNull(),
    description: text("description"),
    level: integer("level").notNull().default(10),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [uniqueIndex("roles_code_idx").on(t.code)],
);

export const userRoles = pgTable(
  "user_roles",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    roleId: uuid("role_id")
      .notNull()
      .references(() => roles.id, { onDelete: "cascade" }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [uniqueIndex("user_roles_unique_idx").on(t.userId, t.roleId), index("user_roles_user_idx").on(t.userId)],
);

export const sessions = pgTable(
  "sessions",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    tokenHash: text("token_hash").notNull(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    userAgent: text("user_agent"),
    ipAddress: text("ip_address"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [uniqueIndex("sessions_token_hash_idx").on(t.tokenHash), index("sessions_user_idx").on(t.userId)],
);

export const passwordResetTokens = pgTable(
  "password_reset_tokens",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    tokenHash: text("token_hash").notNull(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    usedAt: timestamp("used_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [uniqueIndex("password_reset_token_hash_idx").on(t.tokenHash)],
);

/* ------------------------------------------------------------------ */
/* Sarana: gedung & ruangan                                            */
/* ------------------------------------------------------------------ */

export const buildings = pgTable(
  "buildings",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    code: text("code").notNull(),
    name: text("name").notNull(),
    address: text("address"),
    description: text("description"),
    status: text("status").notNull().default("ACTIVE"),
    sortOrder: integer("sort_order").notNull().default(0),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [uniqueIndex("buildings_code_idx").on(t.code)],
);

export const rooms = pgTable(
  "rooms",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    buildingId: uuid("building_id")
      .notNull()
      .references(() => buildings.id, { onDelete: "cascade" }),
    code: text("code").notNull(),
    name: text("name").notNull(),
    floor: integer("floor").notNull().default(1),
    capacity: integer("capacity").notNull().default(0),
    roomType: text("room_type").notNull().default("OTHER"),
    photoUrl: text("photo_url"),
    facilities: text("facilities").array().notNull().default(sql`'{}'::text[]`),
    status: text("status").notNull().default("ACTIVE"), // ACTIVE | INACTIVE | MAINTENANCE
    operationalStart: time("operational_start").notNull().default("07:00"),
    operationalEnd: time("operational_end").notNull().default("21:00"),
    minLeadTimeDays: integer("min_lead_time_days").notNull().default(1),
    maxBookingHours: integer("max_booking_hours"),
    requiresLabApproval: boolean("requires_lab_approval").notNull().default(false),
    allowedUserTypes: text("allowed_user_types").array().notNull().default(sql`'{}'::text[]`),
    description: text("description"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex("rooms_code_idx").on(t.code),
    index("rooms_building_idx").on(t.buildingId),
    index("rooms_status_idx").on(t.status),
    check("rooms_status_check", sql`${t.status} IN ('ACTIVE','INACTIVE','MAINTENANCE')`),
  ],
);

export const roomRules = pgTable(
  "room_rules",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    roomId: uuid("room_id").references(() => rooms.id, { onDelete: "cascade" }),
    buildingId: uuid("building_id").references(() => buildings.id, { onDelete: "cascade" }),
    ruleKey: text("rule_key").notNull(),
    ruleValue: jsonb("rule_value"),
    description: text("description"),
    isActive: boolean("is_active").notNull().default(true),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("room_rules_room_idx").on(t.roomId), index("room_rules_key_idx").on(t.ruleKey)],
);

export const roomBlackoutDates = pgTable(
  "room_blackout_dates",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    roomId: uuid("room_id").references(() => rooms.id, { onDelete: "cascade" }),
    blackoutDate: date("blackout_date").notNull(),
    startTime: time("start_time").notNull().default("00:00"),
    endTime: time("end_time").notNull().default("23:59"),
    reason: text("reason").notNull(),
    createdById: uuid("created_by_id").references(() => users.id, { onDelete: "set null" }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("room_blackout_date_idx").on(t.blackoutDate), index("room_blackout_room_idx").on(t.roomId)],
);

/* ------------------------------------------------------------------ */
/* Transaksi utama: requests                                           */
/* ------------------------------------------------------------------ */

export const requests = pgTable(
  "requests",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    registrationNumber: text("registration_number"),
    requestType: text("request_type").notNull(), // EVENT_ONLY | ROOM_ONLY | EVENT_AND_ROOM
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    departmentId: uuid("department_id").references(() => departments.id, {
      onDelete: "set null",
    }),
    status: text("status").notNull().default("DRAFT"),

    // Identitas pengusul (Step 2)
    proposerName: text("proposer_name"),
    proposerNipNim: text("proposer_nip_nim"),
    proposerEmail: text("proposer_email"),
    proposerPhone: text("proposer_phone"),
    programStudi: text("program_studi"),
    unitOrganization: text("unit_organization"),
    responsibleName: text("responsible_name"),
    responsibleContact: text("responsible_contact"),

    // Pengecualian aturan (lead time mendadak)
    exceptionReason: text("exception_reason"),
    exceptionApprovedById: uuid("exception_approved_by_id").references(() => users.id, {
      onDelete: "set null",
    }),
    exceptionApprovedAt: timestamp("exception_approved_at", { withTimezone: true }),

    revisionCount: integer("revision_count").notNull().default(0),
    revisionNote: text("revision_note"),
    rejectReason: text("reject_reason"),
    cancelReason: text("cancel_reason"),
    adminNote: text("admin_note"),

    submittedAt: timestamp("submitted_at", { withTimezone: true }),
    verifiedAt: timestamp("verified_at", { withTimezone: true }),
    approvedAt: timestamp("approved_at", { withTimezone: true }),
    rejectedAt: timestamp("rejected_at", { withTimezone: true }),
    cancelledAt: timestamp("cancelled_at", { withTimezone: true }),
    startedAt: timestamp("started_at", { withTimezone: true }),
    completedAt: timestamp("completed_at", { withTimezone: true }),
    closedAt: timestamp("closed_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex("requests_registration_number_idx").on(t.registrationNumber),
    index("requests_user_idx").on(t.userId),
    index("requests_status_idx").on(t.status),
    index("requests_type_idx").on(t.requestType),
    index("requests_created_idx").on(t.createdAt),
    check(
      "requests_type_check",
      sql`${t.requestType} IN ('EVENT_ONLY','ROOM_ONLY','EVENT_AND_ROOM')`,
    ),
  ],
);

export const activities = pgTable(
  "activities",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    requestId: uuid("request_id")
      .notNull()
      .references(() => requests.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    activityType: text("activity_type").notNull().default("LAINNYA"),
    organizer: text("organizer"),
    description: text("description"),
    objectives: text("objectives"),
    targetParticipants: text("target_participants"),
    participantCount: integer("participant_count").notNull().default(0),
    speakerName: text("speaker_name"),
    speakerInstitution: text("speaker_institution"),
    speakerStatus: text("speaker_status").notNull().default("NOT_REQUIRED"),
    speakerHonorarium: numeric("speaker_honorarium", { precision: 15, scale: 2 }).notNull().default("0"),
    notes: text("notes"),

    startDate: date("start_date"),
    endDate: date("end_date"),
    prepDate: date("prep_date"),
    startTime: time("start_time"),
    endTime: time("end_time"),
    facilityDate: date("facility_date"),
    facilityStart: time("facility_start"),
    facilityEnd: time("facility_end"),
    scheduleNotes: text("schedule_notes"),

    picName: text("pic_name"),
    picPhone: text("pic_phone"),
    status: text("status").notNull().default("PLANNED"), // PLANNED | ONGOING | FINISHED
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex("activities_request_idx").on(t.requestId),
    index("activities_start_date_idx").on(t.startDate),
    index("activities_type_idx").on(t.activityType),
  ],
);

export const roomBookings = pgTable(
  "room_bookings",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    requestId: uuid("request_id")
      .notNull()
      .references(() => requests.id, { onDelete: "cascade" }),
    roomId: uuid("room_id")
      .notNull()
      .references(() => rooms.id, { onDelete: "cascade" }),
    bookingDate: date("booking_date").notNull(),
    startTime: time("start_time").notNull(),
    endTime: time("end_time").notNull(),
    /** Rentang waktu absolut (WIB) yang dilindungi exclusion constraint. */
    startsAt: timestamp("starts_at", { withTimezone: true }).notNull(),
    endsAt: timestamp("ends_at", { withTimezone: true }).notNull(),
    purpose: text("purpose"),
    participantCount: integer("participant_count").notNull().default(0),
    facilitiesNeeded: text("facilities_needed").array().notNull().default(sql`'{}'::text[]`),
    status: text("status").notNull().default("PENDING"), // PENDING | APPROVED | REJECTED | CANCELLED
    approvedById: uuid("approved_by_id").references(() => users.id, { onDelete: "set null" }),
    approvedAt: timestamp("approved_at", { withTimezone: true }),
    rejectionReason: text("rejection_reason"),
    cancelledAt: timestamp("cancelled_at", { withTimezone: true }),
    notes: text("notes"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index("room_bookings_request_idx").on(t.requestId),
    index("room_bookings_room_date_idx").on(t.roomId, t.bookingDate),
    index("room_bookings_status_idx").on(t.status),
    index("room_bookings_range_idx").on(t.startsAt, t.endsAt),
    check("room_bookings_time_check", sql`${t.endsAt} > ${t.startsAt}`),
  ],
);

export const budgets = pgTable(
  "budgets",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    requestId: uuid("request_id")
      .notNull()
      .references(() => requests.id, { onDelete: "cascade" }),
    fundingSource: text("funding_source"),
    fundStatus: text("fund_status").notNull().default("UNKNOWN"),
    estimatedAmount: numeric("estimated_amount", { precision: 15, scale: 2 }).notNull().default("0"),
    requestedAmount: numeric("requested_amount", { precision: 15, scale: 2 }).notNull().default("0"),
    approvedAmount: numeric("approved_amount", { precision: 15, scale: 2 }).notNull().default("0"),
    realizedAmount: numeric("realized_amount", { precision: 15, scale: 2 }).notNull().default("0"),
    notes: text("notes"),
    updatedById: uuid("updated_by_id").references(() => users.id, { onDelete: "set null" }),
    approvedAt: timestamp("approved_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [uniqueIndex("budgets_request_idx").on(t.requestId)],
);

export const activityRequirements = pgTable(
  "activity_requirements",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    requestId: uuid("request_id")
      .notNull()
      .references(() => requests.id, { onDelete: "cascade" }),
    requirementType: text("requirement_type").notNull(),
    quantity: integer("quantity").notNull().default(1),
    unit: text("unit"),
    details: jsonb("details"),
    notes: text("notes"),
    status: text("status").notNull().default("PENDING"), // PENDING | READY | FULFILLED | REJECTED
    fulfilledById: uuid("fulfilled_by_id").references(() => users.id, { onDelete: "set null" }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("activity_requirements_request_idx").on(t.requestId)],
);

export const documents = pgTable(
  "documents",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    requestId: uuid("request_id").references(() => requests.id, { onDelete: "cascade" }),
    uploadedById: uuid("uploaded_by_id").references(() => users.id, { onDelete: "set null" }),
    documentType: text("document_type").notNull().default("LAINNYA"),
    title: text("title").notNull(),
    fileName: text("file_name").notNull(),
    filePath: text("file_path").notNull(),
    mimeType: text("mime_type"),
    sizeBytes: integer("size_bytes").notNull().default(0),
    version: integer("version").notNull().default(1),
    isCurrent: boolean("is_current").notNull().default(true),
    bucket: text("bucket").notNull().default("sipak-private"),
    checksum: text("checksum"),
    note: text("note"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index("documents_request_idx").on(t.requestId),
    index("documents_type_idx").on(t.documentType),
    uniqueIndex("documents_version_idx").on(t.requestId, t.documentType, t.title, t.version),
  ],
);

export const committees = pgTable(
  "committees",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    requestId: uuid("request_id")
      .notNull()
      .references(() => requests.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    description: text("description"),
    createdById: uuid("created_by_id").references(() => users.id, { onDelete: "set null" }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("committees_request_idx").on(t.requestId)],
);

export const committeeMembers = pgTable(
  "committee_members",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    committeeId: uuid("committee_id")
      .notNull()
      .references(() => committees.id, { onDelete: "cascade" }),
    userId: uuid("user_id").references(() => users.id, { onDelete: "set null" }),
    name: text("name").notNull(),
    nipNim: text("nip_nim"),
    position: text("position"),
    email: text("email"),
    phone: text("phone"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("committee_members_committee_idx").on(t.committeeId)],
);

/* ------------------------------------------------------------------ */
/* Workflow, notifikasi, audit                                         */
/* ------------------------------------------------------------------ */

export const approvals = pgTable(
  "approvals",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    requestId: uuid("request_id")
      .notNull()
      .references(() => requests.id, { onDelete: "cascade" }),
    stage: text("stage").notNull(), // VERIFIKASI | REVISI | ANGGARAN | RUANGAN | PERSETUJUAN | LAPORAN
    action: text("action").notNull(),
    statusBefore: text("status_before"),
    statusAfter: text("status_after"),
    actorId: uuid("actor_id").references(() => users.id, { onDelete: "set null" }),
    actorName: text("actor_name"),
    notes: text("notes"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("approvals_request_idx").on(t.requestId)],
);

export const requestComments = pgTable(
  "request_comments",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    requestId: uuid("request_id")
      .notNull()
      .references(() => requests.id, { onDelete: "cascade" }),
    authorId: uuid("author_id").references(() => users.id, { onDelete: "set null" }),
    authorName: text("author_name"),
    body: text("body").notNull(),
    isInternal: boolean("is_internal").notNull().default(false),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("request_comments_request_idx").on(t.requestId)],
);

export const notifications = pgTable(
  "notifications",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    requestId: uuid("request_id").references(() => requests.id, { onDelete: "cascade" }),
    type: text("type").notNull(),
    title: text("title").notNull(),
    message: text("message"),
    linkUrl: text("link_url"),
    channel: text("channel").notNull().default("IN_APP"),
    isRead: boolean("is_read").notNull().default(false),
    readAt: timestamp("read_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index("notifications_user_idx").on(t.userId, t.isRead),
    index("notifications_created_idx").on(t.createdAt),
  ],
);

export const activityLogs = pgTable(
  "activity_logs",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    actorId: uuid("actor_id").references(() => users.id, { onDelete: "set null" }),
    actorName: text("actor_name"),
    action: text("action").notNull(),
    entityType: text("entity_type").notNull(),
    entityId: text("entity_id"),
    description: text("description"),
    metadata: jsonb("metadata"),
    ipAddress: text("ip_address"),
    userAgent: text("user_agent"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index("activity_logs_entity_idx").on(t.entityType, t.entityId),
    index("activity_logs_actor_idx").on(t.actorId),
    index("activity_logs_created_idx").on(t.createdAt),
  ],
);

export const internalTasks = pgTable(
  "internal_tasks",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    requestId: uuid("request_id").references(() => requests.id, { onDelete: "cascade" }),
    title: text("title").notNull(),
    taskType: text("task_type").notNull().default("LAINNYA"),
    description: text("description"),
    assigneeId: uuid("assignee_id").references(() => users.id, { onDelete: "set null" }),
    createdById: uuid("created_by_id").references(() => users.id, { onDelete: "set null" }),
    dueDate: timestamp("due_date", { withTimezone: true }),
    priority: text("priority").notNull().default("NORMAL"),
    status: text("status").notNull().default("PENDING"), // PENDING | IN_PROGRESS | COMPLETED | CANCELLED
    notes: text("notes"),
    completedAt: timestamp("completed_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index("internal_tasks_assignee_idx").on(t.assigneeId),
    index("internal_tasks_request_idx").on(t.requestId),
    index("internal_tasks_status_idx").on(t.status),
  ],
);

export const taskHistories = pgTable(
  "task_histories",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    taskId: uuid("task_id")
      .notNull()
      .references(() => internalTasks.id, { onDelete: "cascade" }),
    statusBefore: text("status_before"),
    statusAfter: text("status_after"),
    note: text("note"),
    actorId: uuid("actor_id").references(() => users.id, { onDelete: "set null" }),
    actorName: text("actor_name"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("task_histories_task_idx").on(t.taskId)],
);

export const holidays = pgTable(
  "holidays",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    holidayDate: date("holiday_date").notNull(),
    name: text("name").notNull(),
    type: text("type").notNull().default("NATIONAL"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [uniqueIndex("holidays_date_idx").on(t.holidayDate)],
);

export const emailLogs = pgTable(
  "email_logs",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    toEmail: text("to_email").notNull(),
    subject: text("subject").notNull(),
    template: text("template"),
    entityType: text("entity_type"),
    entityId: text("entity_id"),
    status: text("status").notNull().default("QUEUED"), // SENT | FAILED | SKIPPED | QUEUED
    provider: text("provider"),
    error: text("error"),
    sentAt: timestamp("sent_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("email_logs_status_idx").on(t.status), index("email_logs_created_idx").on(t.createdAt)],
);

export const systemSettings = pgTable(
  "system_settings",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    key: text("key").notNull(),
    value: jsonb("value"),
    description: text("description"),
    updatedById: uuid("updated_by_id").references(() => users.id, { onDelete: "set null" }),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [uniqueIndex("system_settings_key_idx").on(t.key)],
);

export const documentTemplates = pgTable(
  "document_templates",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    code: text("code").notNull(),
    name: text("name").notNull(),
    category: text("category"),
    content: text("content"),
    isActive: boolean("is_active").notNull().default(true),
    updatedById: uuid("updated_by_id").references(() => users.id, { onDelete: "set null" }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [uniqueIndex("document_templates_code_idx").on(t.code)],
);

/** Counter atomik untuk nomor registrasi SIPAK/TAHUN/NOMOR. */
export const registrationCounters = pgTable(
  "registration_counters",
  {
    year: integer("year").primaryKey(),
    lastNumber: integer("last_number").notNull().default(0),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
);

/* ------------------------------------------------------------------ */
/* Tipe inferensi                                                      */
/* ------------------------------------------------------------------ */

export type Department = typeof departments.$inferSelect;
export type User = typeof users.$inferSelect;
export type Role = typeof roles.$inferSelect;
export type UserRole = typeof userRoles.$inferSelect;
export type Session = typeof sessions.$inferSelect;
export type Building = typeof buildings.$inferSelect;
export type Room = typeof rooms.$inferSelect;
export type RoomRule = typeof roomRules.$inferSelect;
export type RoomBlackoutDate = typeof roomBlackoutDates.$inferSelect;
export type Request = typeof requests.$inferSelect;
export type Activity = typeof activities.$inferSelect;
export type RoomBooking = typeof roomBookings.$inferSelect;
export type Budget = typeof budgets.$inferSelect;
export type ActivityRequirement = typeof activityRequirements.$inferSelect;
export type Document = typeof documents.$inferSelect;
export type Committee = typeof committees.$inferSelect;
export type CommitteeMember = typeof committeeMembers.$inferSelect;
export type Approval = typeof approvals.$inferSelect;
export type RequestComment = typeof requestComments.$inferSelect;
export type Notification = typeof notifications.$inferSelect;
export type ActivityLog = typeof activityLogs.$inferSelect;
export type InternalTask = typeof internalTasks.$inferSelect;
export type TaskHistory = typeof taskHistories.$inferSelect;
export type Holiday = typeof holidays.$inferSelect;
export type EmailLog = typeof emailLogs.$inferSelect;
export type SystemSetting = typeof systemSettings.$inferSelect;
export type DocumentTemplate = typeof documentTemplates.$inferSelect;
