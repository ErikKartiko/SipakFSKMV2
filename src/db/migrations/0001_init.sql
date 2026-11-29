-- =============================================================================
-- SIPAK FASILKOM — Migration 0001 (init)
-- Sistem Informasi Pengajuan Kegiatan dan Peminjaman Sarana
-- Fakultas Ilmu Komputer Universitas Jember
-- Idempotent: aman dijalankan berulang kali.
-- =============================================================================

CREATE EXTENSION IF NOT EXISTS btree_gist;
CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- -----------------------------------------------------------------------------
-- Master data
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS departments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  code text NOT NULL,
  name text NOT NULL,
  type text NOT NULL DEFAULT 'PRODI',
  head_name text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT departments_type_check CHECK (type IN ('PRODI','UNIT'))
);
CREATE UNIQUE INDEX IF NOT EXISTS departments_code_idx ON departments (code);

CREATE TABLE IF NOT EXISTS users (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  email text NOT NULL,
  password_hash text NOT NULL,
  full_name text NOT NULL,
  nip_nim text,
  phone text,
  department_id uuid REFERENCES departments(id) ON DELETE SET NULL,
  user_type text NOT NULL DEFAULT 'STUDENT',
  status text NOT NULL DEFAULT 'ACTIVE',
  email_verified_at timestamptz,
  must_change_password boolean NOT NULL DEFAULT false,
  avatar_url text,
  last_login_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT users_status_check CHECK (status IN ('ACTIVE','INACTIVE','PENDING'))
);
CREATE UNIQUE INDEX IF NOT EXISTS users_email_idx ON users (email);
CREATE INDEX IF NOT EXISTS users_department_idx ON users (department_id);
CREATE INDEX IF NOT EXISTS users_status_idx ON users (status);

CREATE TABLE IF NOT EXISTS roles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  code text NOT NULL,
  name text NOT NULL,
  description text,
  level integer NOT NULL DEFAULT 10,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS roles_code_idx ON roles (code);

CREATE TABLE IF NOT EXISTS user_roles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  role_id uuid NOT NULL REFERENCES roles(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS user_roles_unique_idx ON user_roles (user_id, role_id);
CREATE INDEX IF NOT EXISTS user_roles_user_idx ON user_roles (user_id);

CREATE TABLE IF NOT EXISTS sessions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  token_hash text NOT NULL,
  expires_at timestamptz NOT NULL,
  user_agent text,
  ip_address text,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS sessions_token_hash_idx ON sessions (token_hash);
CREATE INDEX IF NOT EXISTS sessions_user_idx ON sessions (user_id);

CREATE TABLE IF NOT EXISTS password_reset_tokens (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  token_hash text NOT NULL,
  expires_at timestamptz NOT NULL,
  used_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS password_reset_token_hash_idx ON password_reset_tokens (token_hash);

-- -----------------------------------------------------------------------------
-- Sarana
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS buildings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  code text NOT NULL,
  name text NOT NULL,
  address text,
  description text,
  status text NOT NULL DEFAULT 'ACTIVE',
  sort_order integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS buildings_code_idx ON buildings (code);

CREATE TABLE IF NOT EXISTS rooms (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  building_id uuid NOT NULL REFERENCES buildings(id) ON DELETE CASCADE,
  code text NOT NULL,
  name text NOT NULL,
  floor integer NOT NULL DEFAULT 1,
  capacity integer NOT NULL DEFAULT 0,
  room_type text NOT NULL DEFAULT 'OTHER',
  photo_url text,
  facilities text[] NOT NULL DEFAULT '{}'::text[],
  status text NOT NULL DEFAULT 'ACTIVE',
  operational_start time NOT NULL DEFAULT '07:00',
  operational_end time NOT NULL DEFAULT '21:00',
  min_lead_time_days integer NOT NULL DEFAULT 1,
  max_booking_hours integer,
  requires_lab_approval boolean NOT NULL DEFAULT false,
  allowed_user_types text[] NOT NULL DEFAULT '{}'::text[],
  description text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT rooms_status_check CHECK (status IN ('ACTIVE','INACTIVE','MAINTENANCE'))
);
CREATE UNIQUE INDEX IF NOT EXISTS rooms_code_idx ON rooms (code);
CREATE INDEX IF NOT EXISTS rooms_building_idx ON rooms (building_id);
CREATE INDEX IF NOT EXISTS rooms_status_idx ON rooms (status);

CREATE TABLE IF NOT EXISTS room_rules (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  room_id uuid REFERENCES rooms(id) ON DELETE CASCADE,
  building_id uuid REFERENCES buildings(id) ON DELETE CASCADE,
  rule_key text NOT NULL,
  rule_value jsonb,
  description text,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS room_rules_room_idx ON room_rules (room_id);
CREATE INDEX IF NOT EXISTS room_rules_key_idx ON room_rules (rule_key);

CREATE TABLE IF NOT EXISTS room_blackout_dates (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  room_id uuid REFERENCES rooms(id) ON DELETE CASCADE,
  blackout_date date NOT NULL,
  start_time time NOT NULL DEFAULT '00:00',
  end_time time NOT NULL DEFAULT '23:59',
  reason text NOT NULL,
  created_by_id uuid REFERENCES users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS room_blackout_date_idx ON room_blackout_dates (blackout_date);
CREATE INDEX IF NOT EXISTS room_blackout_room_idx ON room_blackout_dates (room_id);

-- -----------------------------------------------------------------------------
-- Transaksi utama
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  registration_number text,
  request_type text NOT NULL,
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  department_id uuid REFERENCES departments(id) ON DELETE SET NULL,
  status text NOT NULL DEFAULT 'DRAFT',
  proposer_name text,
  proposer_nip_nim text,
  proposer_email text,
  proposer_phone text,
  program_studi text,
  unit_organization text,
  responsible_name text,
  responsible_contact text,
  exception_reason text,
  exception_approved_by_id uuid REFERENCES users(id) ON DELETE SET NULL,
  exception_approved_at timestamptz,
  revision_count integer NOT NULL DEFAULT 0,
  revision_note text,
  reject_reason text,
  cancel_reason text,
  admin_note text,
  submitted_at timestamptz,
  verified_at timestamptz,
  approved_at timestamptz,
  rejected_at timestamptz,
  cancelled_at timestamptz,
  started_at timestamptz,
  completed_at timestamptz,
  closed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT requests_type_check CHECK (request_type IN ('EVENT_ONLY','ROOM_ONLY','EVENT_AND_ROOM'))
);
CREATE UNIQUE INDEX IF NOT EXISTS requests_registration_number_idx ON requests (registration_number);
CREATE INDEX IF NOT EXISTS requests_user_idx ON requests (user_id);
CREATE INDEX IF NOT EXISTS requests_status_idx ON requests (status);
CREATE INDEX IF NOT EXISTS requests_type_idx ON requests (request_type);
CREATE INDEX IF NOT EXISTS requests_created_idx ON requests (created_at);

CREATE TABLE IF NOT EXISTS activities (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  request_id uuid NOT NULL REFERENCES requests(id) ON DELETE CASCADE,
  name text NOT NULL,
  activity_type text NOT NULL DEFAULT 'LAINNYA',
  organizer text,
  description text,
  objectives text,
  target_participants text,
  participant_count integer NOT NULL DEFAULT 0,
  speaker_name text,
  speaker_institution text,
  speaker_status text NOT NULL DEFAULT 'NOT_REQUIRED',
  speaker_honorarium numeric(15,2) NOT NULL DEFAULT '0',
  notes text,
  start_date date,
  end_date date,
  prep_date date,
  start_time time,
  end_time time,
  facility_date date,
  facility_start time,
  facility_end time,
  schedule_notes text,
  pic_name text,
  pic_phone text,
  status text NOT NULL DEFAULT 'PLANNED',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS activities_request_idx ON activities (request_id);
CREATE INDEX IF NOT EXISTS activities_start_date_idx ON activities (start_date);
CREATE INDEX IF NOT EXISTS activities_type_idx ON activities (activity_type);

CREATE TABLE IF NOT EXISTS room_bookings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  request_id uuid NOT NULL REFERENCES requests(id) ON DELETE CASCADE,
  room_id uuid NOT NULL REFERENCES rooms(id) ON DELETE CASCADE,
  booking_date date NOT NULL,
  start_time time NOT NULL,
  end_time time NOT NULL,
  starts_at timestamptz NOT NULL,
  ends_at timestamptz NOT NULL,
  purpose text,
  participant_count integer NOT NULL DEFAULT 0,
  facilities_needed text[] NOT NULL DEFAULT '{}'::text[],
  status text NOT NULL DEFAULT 'PENDING',
  approved_by_id uuid REFERENCES users(id) ON DELETE SET NULL,
  approved_at timestamptz,
  rejection_reason text,
  cancelled_at timestamptz,
  notes text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT room_bookings_time_check CHECK (ends_at > starts_at)
);
CREATE INDEX IF NOT EXISTS room_bookings_request_idx ON room_bookings (request_id);
CREATE INDEX IF NOT EXISTS room_bookings_room_date_idx ON room_bookings (room_id, booking_date);
CREATE INDEX IF NOT EXISTS room_bookings_status_idx ON room_bookings (status);
CREATE INDEX IF NOT EXISTS room_bookings_range_idx ON room_bookings (starts_at, ends_at);

-- PENTING: mencegah dua pemesanan aktif pada ruangan & rentang waktu yang sama.
-- Berlaku untuk status PENDING (menahan slot sementara) dan APPROVED.
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'room_bookings_no_overlap') THEN
    ALTER TABLE room_bookings
      ADD CONSTRAINT room_bookings_no_overlap
      EXCLUDE USING gist (
        room_id WITH =,
        tstzrange(starts_at, ends_at) WITH &&
      ) WHERE (status IN ('PENDING','APPROVED'));
  END IF;
END $$;

CREATE TABLE IF NOT EXISTS budgets (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  request_id uuid NOT NULL REFERENCES requests(id) ON DELETE CASCADE,
  funding_source text,
  fund_status text NOT NULL DEFAULT 'UNKNOWN',
  estimated_amount numeric(15,2) NOT NULL DEFAULT '0',
  requested_amount numeric(15,2) NOT NULL DEFAULT '0',
  approved_amount numeric(15,2) NOT NULL DEFAULT '0',
  realized_amount numeric(15,2) NOT NULL DEFAULT '0',
  notes text,
  updated_by_id uuid REFERENCES users(id) ON DELETE SET NULL,
  approved_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS budgets_request_idx ON budgets (request_id);

CREATE TABLE IF NOT EXISTS activity_requirements (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  request_id uuid NOT NULL REFERENCES requests(id) ON DELETE CASCADE,
  requirement_type text NOT NULL,
  quantity integer NOT NULL DEFAULT 1,
  unit text,
  details jsonb,
  notes text,
  status text NOT NULL DEFAULT 'PENDING',
  fulfilled_by_id uuid REFERENCES users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS activity_requirements_request_idx ON activity_requirements (request_id);

CREATE TABLE IF NOT EXISTS documents (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  request_id uuid REFERENCES requests(id) ON DELETE CASCADE,
  uploaded_by_id uuid REFERENCES users(id) ON DELETE SET NULL,
  document_type text NOT NULL DEFAULT 'LAINNYA',
  title text NOT NULL,
  file_name text NOT NULL,
  file_path text NOT NULL,
  mime_type text,
  size_bytes integer NOT NULL DEFAULT 0,
  version integer NOT NULL DEFAULT 1,
  is_current boolean NOT NULL DEFAULT true,
  bucket text NOT NULL DEFAULT 'sipak-private',
  checksum text,
  note text,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS documents_request_idx ON documents (request_id);
CREATE INDEX IF NOT EXISTS documents_type_idx ON documents (document_type);
CREATE UNIQUE INDEX IF NOT EXISTS documents_version_idx ON documents (request_id, document_type, title, version);

CREATE TABLE IF NOT EXISTS committees (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  request_id uuid NOT NULL REFERENCES requests(id) ON DELETE CASCADE,
  name text NOT NULL,
  description text,
  created_by_id uuid REFERENCES users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS committees_request_idx ON committees (request_id);

CREATE TABLE IF NOT EXISTS committee_members (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  committee_id uuid NOT NULL REFERENCES committees(id) ON DELETE CASCADE,
  user_id uuid REFERENCES users(id) ON DELETE SET NULL,
  name text NOT NULL,
  nip_nim text,
  position text,
  email text,
  phone text,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS committee_members_committee_idx ON committee_members (committee_id);

-- -----------------------------------------------------------------------------
-- Workflow, notifikasi, audit
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS approvals (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  request_id uuid NOT NULL REFERENCES requests(id) ON DELETE CASCADE,
  stage text NOT NULL,
  action text NOT NULL,
  status_before text,
  status_after text,
  actor_id uuid REFERENCES users(id) ON DELETE SET NULL,
  actor_name text,
  notes text,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS approvals_request_idx ON approvals (request_id);

CREATE TABLE IF NOT EXISTS request_comments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  request_id uuid NOT NULL REFERENCES requests(id) ON DELETE CASCADE,
  author_id uuid REFERENCES users(id) ON DELETE SET NULL,
  author_name text,
  body text NOT NULL,
  is_internal boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS request_comments_request_idx ON request_comments (request_id);

CREATE TABLE IF NOT EXISTS notifications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  request_id uuid REFERENCES requests(id) ON DELETE CASCADE,
  type text NOT NULL,
  title text NOT NULL,
  message text,
  link_url text,
  channel text NOT NULL DEFAULT 'IN_APP',
  is_read boolean NOT NULL DEFAULT false,
  read_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS notifications_user_idx ON notifications (user_id, is_read);
CREATE INDEX IF NOT EXISTS notifications_created_idx ON notifications (created_at);

CREATE TABLE IF NOT EXISTS activity_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_id uuid REFERENCES users(id) ON DELETE SET NULL,
  actor_name text,
  action text NOT NULL,
  entity_type text NOT NULL,
  entity_id text,
  description text,
  metadata jsonb,
  ip_address text,
  user_agent text,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS activity_logs_entity_idx ON activity_logs (entity_type, entity_id);
CREATE INDEX IF NOT EXISTS activity_logs_actor_idx ON activity_logs (actor_id);
CREATE INDEX IF NOT EXISTS activity_logs_created_idx ON activity_logs (created_at);

CREATE TABLE IF NOT EXISTS internal_tasks (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  request_id uuid REFERENCES requests(id) ON DELETE CASCADE,
  title text NOT NULL,
  task_type text NOT NULL DEFAULT 'LAINNYA',
  description text,
  assignee_id uuid REFERENCES users(id) ON DELETE SET NULL,
  created_by_id uuid REFERENCES users(id) ON DELETE SET NULL,
  due_date timestamptz,
  priority text NOT NULL DEFAULT 'NORMAL',
  status text NOT NULL DEFAULT 'PENDING',
  notes text,
  completed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS internal_tasks_assignee_idx ON internal_tasks (assignee_id);
CREATE INDEX IF NOT EXISTS internal_tasks_request_idx ON internal_tasks (request_id);
CREATE INDEX IF NOT EXISTS internal_tasks_status_idx ON internal_tasks (status);

CREATE TABLE IF NOT EXISTS task_histories (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  task_id uuid NOT NULL REFERENCES internal_tasks(id) ON DELETE CASCADE,
  status_before text,
  status_after text,
  note text,
  actor_id uuid REFERENCES users(id) ON DELETE SET NULL,
  actor_name text,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS task_histories_task_idx ON task_histories (task_id);

CREATE TABLE IF NOT EXISTS holidays (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  holiday_date date NOT NULL,
  name text NOT NULL,
  type text NOT NULL DEFAULT 'NATIONAL',
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS holidays_date_idx ON holidays (holiday_date);

CREATE TABLE IF NOT EXISTS email_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  to_email text NOT NULL,
  subject text NOT NULL,
  template text,
  entity_type text,
  entity_id text,
  status text NOT NULL DEFAULT 'QUEUED',
  provider text,
  error text,
  sent_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS email_logs_status_idx ON email_logs (status);
CREATE INDEX IF NOT EXISTS email_logs_created_idx ON email_logs (created_at);

CREATE TABLE IF NOT EXISTS system_settings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  key text NOT NULL,
  value jsonb,
  description text,
  updated_by_id uuid REFERENCES users(id) ON DELETE SET NULL,
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS system_settings_key_idx ON system_settings (key);

CREATE TABLE IF NOT EXISTS document_templates (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  code text NOT NULL,
  name text NOT NULL,
  category text,
  content text,
  is_active boolean NOT NULL DEFAULT true,
  updated_by_id uuid REFERENCES users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS document_templates_code_idx ON document_templates (code);

CREATE TABLE IF NOT EXISTS registration_counters (
  year integer PRIMARY KEY,
  last_number integer NOT NULL DEFAULT 0,
  updated_at timestamptz NOT NULL DEFAULT now()
);
