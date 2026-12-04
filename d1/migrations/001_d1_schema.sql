-- ==============================================================================
-- Shrabon Motion — Cloudflare D1 (SQLite) Normalized Schema + Overlap Triggers
-- ==============================================================================
PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS staff_roles (
  id TEXT PRIMARY KEY DEFAULT (lower(hex(randomblob(16)))),
  slug TEXT UNIQUE NOT NULL,
  name TEXT NOT NULL,
  description TEXT,
  is_system INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);

CREATE TABLE IF NOT EXISTS role_permissions (
  id TEXT PRIMARY KEY DEFAULT (lower(hex(randomblob(16)))),
  role_id TEXT NOT NULL REFERENCES staff_roles(id) ON DELETE CASCADE,
  permission TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  UNIQUE (role_id, permission)
);

CREATE TABLE IF NOT EXISTS profiles (
  id TEXT PRIMARY KEY DEFAULT (lower(hex(randomblob(16)))),
  email TEXT UNIQUE NOT NULL,
  full_name TEXT NOT NULL,
  phone TEXT,
  avatar_url TEXT,
  role_id TEXT NOT NULL REFERENCES staff_roles(id) ON DELETE RESTRICT,
  password_hash TEXT,
  is_active INTEGER NOT NULL DEFAULT 1,
  last_login_at TEXT,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);

CREATE TABLE IF NOT EXISTS vehicles (
  id TEXT PRIMARY KEY DEFAULT (lower(hex(randomblob(16)))),
  slug TEXT UNIQUE NOT NULL,
  name_en TEXT NOT NULL,
  name_bn TEXT NOT NULL,
  brand TEXT NOT NULL,
  model TEXT NOT NULL,
  year INTEGER NOT NULL CHECK (year >= 1995 AND year <= 2100),
  category TEXT NOT NULL CHECK (category IN ('sedan', 'suv', 'mpv', 'luxury', 'compact', 'microbus')),
  registration_number TEXT UNIQUE NOT NULL,
  color_en TEXT,
  color_bn TEXT,
  transmission TEXT NOT NULL CHECK (transmission IN ('automatic', 'manual', 'cvt')),
  fuel_type TEXT NOT NULL CHECK (fuel_type IN ('hybrid', 'petrol', 'octane', 'diesel', 'cng', 'ev')),
  seats INTEGER NOT NULL DEFAULT 4 CHECK (seats >= 1 AND seats <= 30),
  luggage_capacity INTEGER NOT NULL DEFAULT 2 CHECK (luggage_capacity >= 0),
  mileage_limit_km_per_day INTEGER,
  base_daily_rate_bdt REAL NOT NULL CHECK (base_daily_rate_bdt >= 0),
  weekly_rate_bdt REAL CHECK (weekly_rate_bdt IS NULL OR weekly_rate_bdt >= 0),
  monthly_rate_bdt REAL CHECK (monthly_rate_bdt IS NULL OR monthly_rate_bdt >= 0),
  extra_day_rate_bdt REAL CHECK (extra_day_rate_bdt IS NULL OR extra_day_rate_bdt >= 0),
  extra_hour_rate_bdt REAL CHECK (extra_hour_rate_bdt IS NULL OR extra_hour_rate_bdt >= 0),
  security_deposit_bdt REAL NOT NULL DEFAULT 0 CHECK (security_deposit_bdt >= 0),
  delivery_charge_bdt REAL NOT NULL DEFAULT 0 CHECK (delivery_charge_bdt >= 0),
  late_fee_per_hour_bdt REAL NOT NULL DEFAULT 0 CHECK (late_fee_per_hour_bdt >= 0),
  chauffeur_available INTEGER NOT NULL DEFAULT 1,
  self_drive_available INTEGER NOT NULL DEFAULT 0,
  operational_status TEXT NOT NULL DEFAULT 'available' CHECK (operational_status IN ('available', 'maintenance', 'archived')),
  is_featured INTEGER NOT NULL DEFAULT 0,
  featured_order INTEGER NOT NULL DEFAULT 0,
  description_en TEXT,
  description_bn TEXT,
  terms_en TEXT,
  terms_bn TEXT,
  features_en TEXT NOT NULL DEFAULT '[]',
  features_bn TEXT NOT NULL DEFAULT '[]',
  specs TEXT NOT NULL DEFAULT '{}',
  insurance_expiry TEXT,
  registration_expiry TEXT,
  fitness_expiry TEXT,
  archived_at TEXT,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);

CREATE TABLE IF NOT EXISTS vehicle_images (
  id TEXT PRIMARY KEY DEFAULT (lower(hex(randomblob(16)))),
  vehicle_id TEXT NOT NULL REFERENCES vehicles(id) ON DELETE CASCADE,
  url TEXT NOT NULL,
  storage_path TEXT,
  alt_en TEXT,
  alt_bn TEXT,
  is_primary INTEGER NOT NULL DEFAULT 0,
  sort_order INTEGER NOT NULL DEFAULT 0,
  width INTEGER,
  height INTEGER,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);

CREATE TABLE IF NOT EXISTS vehicle_documents (
  id TEXT PRIMARY KEY DEFAULT (lower(hex(randomblob(16)))),
  vehicle_id TEXT NOT NULL REFERENCES vehicles(id) ON DELETE CASCADE,
  document_type TEXT NOT NULL CHECK (document_type IN ('registration', 'insurance', 'fitness', 'tax_token', 'route_permit', 'other')),
  document_number TEXT,
  file_url TEXT,
  storage_path TEXT,
  issued_date TEXT,
  expiry_date TEXT,
  notes TEXT,
  uploaded_by TEXT REFERENCES profiles(id) ON DELETE SET NULL,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);

CREATE TABLE IF NOT EXISTS vehicle_availability_blocks (
  id TEXT PRIMARY KEY DEFAULT (lower(hex(randomblob(16)))),
  vehicle_id TEXT NOT NULL REFERENCES vehicles(id) ON DELETE CASCADE,
  start_datetime TEXT NOT NULL,
  end_datetime TEXT,
  is_indefinite INTEGER NOT NULL DEFAULT 0,
  block_type TEXT NOT NULL CHECK (block_type IN ('manual_block', 'maintenance', 'unavailable_until', 'reserved_offline')),
  reason TEXT NOT NULL,
  is_active INTEGER NOT NULL DEFAULT 1,
  created_by TEXT REFERENCES profiles(id) ON DELETE SET NULL,
  released_by TEXT REFERENCES profiles(id) ON DELETE SET NULL,
  released_at TEXT,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  CHECK (is_indefinite = 1 OR (end_datetime IS NOT NULL AND end_datetime > start_datetime))
);

CREATE TABLE IF NOT EXISTS fleet_availability_blocks (
  id TEXT PRIMARY KEY DEFAULT (lower(hex(randomblob(16)))),
  start_datetime TEXT NOT NULL,
  end_datetime TEXT,
  is_indefinite INTEGER NOT NULL DEFAULT 0,
  block_type TEXT NOT NULL DEFAULT 'fleet_shutdown' CHECK (block_type IN ('fleet_shutdown', 'holiday', 'emergency', 'maintenance')),
  reason TEXT NOT NULL,
  is_active INTEGER NOT NULL DEFAULT 1,
  created_by TEXT REFERENCES profiles(id) ON DELETE SET NULL,
  released_by TEXT REFERENCES profiles(id) ON DELETE SET NULL,
  released_at TEXT,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  CHECK (is_indefinite = 1 OR (end_datetime IS NOT NULL AND end_datetime > start_datetime))
);

CREATE TABLE IF NOT EXISTS customers (
  id TEXT PRIMARY KEY DEFAULT (lower(hex(randomblob(16)))),
  full_name TEXT NOT NULL,
  phone TEXT NOT NULL,
  phone_normalized TEXT UNIQUE NOT NULL,
  email TEXT,
  nid_or_passport TEXT,
  driving_license_number TEXT,
  address TEXT,
  notes TEXT,
  is_archived INTEGER NOT NULL DEFAULT 0,
  archived_at TEXT,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);

CREATE TABLE IF NOT EXISTS pricing_rules (
  id TEXT PRIMARY KEY DEFAULT (lower(hex(randomblob(16)))),
  vehicle_id TEXT REFERENCES vehicles(id) ON DELETE CASCADE,
  name_en TEXT NOT NULL,
  name_bn TEXT NOT NULL,
  rule_type TEXT NOT NULL CHECK (rule_type IN ('seasonal', 'weekend', 'duration_discount', 'surcharge')),
  multiplier REAL NOT NULL DEFAULT 1.0 CHECK (multiplier > 0),
  flat_adjustment_bdt REAL NOT NULL DEFAULT 0,
  min_days INTEGER,
  max_days INTEGER,
  start_date TEXT,
  end_date TEXT,
  is_active INTEGER NOT NULL DEFAULT 1,
  priority INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);

CREATE TABLE IF NOT EXISTS coupons (
  id TEXT PRIMARY KEY DEFAULT (lower(hex(randomblob(16)))),
  code TEXT UNIQUE NOT NULL,
  description_en TEXT,
  description_bn TEXT,
  discount_type TEXT NOT NULL CHECK (discount_type IN ('percentage', 'fixed')),
  discount_value REAL NOT NULL CHECK (discount_value > 0),
  min_order_bdt REAL NOT NULL DEFAULT 0,
  max_discount_bdt REAL,
  usage_limit INTEGER,
  used_count INTEGER NOT NULL DEFAULT 0,
  valid_from TEXT,
  valid_until TEXT,
  is_active INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);

CREATE TABLE IF NOT EXISTS bookings (
  id TEXT PRIMARY KEY DEFAULT (lower(hex(randomblob(16)))),
  booking_code TEXT UNIQUE NOT NULL,
  tracking_token_hash TEXT UNIQUE NOT NULL,
  vehicle_id TEXT NOT NULL REFERENCES vehicles(id) ON DELETE RESTRICT,
  customer_id TEXT NOT NULL REFERENCES customers(id) ON DELETE RESTRICT,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (
    status IN ('pending', 'under_review', 'approved', 'confirmed', 'active', 'completed', 'rejected', 'cancelled')
  ),
  pickup_datetime TEXT NOT NULL,
  return_datetime TEXT NOT NULL,
  effective_return_datetime TEXT NOT NULL,
  actual_return_datetime TEXT,
  pickup_location TEXT NOT NULL,
  dropoff_location TEXT,
  delivery_preference TEXT NOT NULL DEFAULT 'pickup_hub',
  drive_mode TEXT NOT NULL DEFAULT 'with_driver',
  customer_name TEXT NOT NULL,
  customer_phone TEXT NOT NULL,
  customer_email TEXT,
  driving_license_details TEXT,
  customer_notes TEXT,
  admin_notes TEXT,
  cancellation_reason TEXT,
  rejection_reason TEXT,
  coupon_code TEXT,
  hold_active INTEGER NOT NULL DEFAULT 0,
  hold_expires_at TEXT,
  hold_extended_count INTEGER NOT NULL DEFAULT 0,
  hold_released_at TEXT,
  estimated_total_bdt REAL NOT NULL CHECK (estimated_total_bdt >= 0),
  final_total_bdt REAL NOT NULL CHECK (final_total_bdt >= 0),
  security_deposit_bdt REAL NOT NULL DEFAULT 0 CHECK (security_deposit_bdt >= 0),
  paid_rental_bdt REAL NOT NULL DEFAULT 0 CHECK (paid_rental_bdt >= 0),
  paid_deposit_bdt REAL NOT NULL DEFAULT 0 CHECK (paid_deposit_bdt >= 0),
  late_fee_bdt REAL NOT NULL DEFAULT 0 CHECK (late_fee_bdt >= 0),
  assigned_staff_id TEXT REFERENCES profiles(id) ON DELETE SET NULL,
  confirmed_at TEXT,
  started_at TEXT,
  completed_at TEXT,
  cancelled_at TEXT,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  CHECK (return_datetime > pickup_datetime),
  CHECK (effective_return_datetime >= return_datetime)
);

CREATE TABLE IF NOT EXISTS booking_status_history (
  id TEXT PRIMARY KEY DEFAULT (lower(hex(randomblob(16)))),
  booking_id TEXT NOT NULL REFERENCES bookings(id) ON DELETE CASCADE,
  from_status TEXT,
  to_status TEXT NOT NULL,
  changed_by TEXT REFERENCES profiles(id) ON DELETE SET NULL,
  actor_type TEXT NOT NULL DEFAULT 'admin',
  reason TEXT,
  metadata TEXT NOT NULL DEFAULT '{}',
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);

CREATE TABLE IF NOT EXISTS booking_price_snapshots (
  id TEXT PRIMARY KEY DEFAULT (lower(hex(randomblob(16)))),
  booking_id TEXT UNIQUE NOT NULL REFERENCES bookings(id) ON DELETE CASCADE,
  pricing_tier TEXT NOT NULL,
  duration_hours REAL NOT NULL,
  duration_days INTEGER NOT NULL,
  extra_days INTEGER NOT NULL DEFAULT 0,
  extra_hours INTEGER NOT NULL DEFAULT 0,
  base_rate_bdt REAL NOT NULL,
  base_subtotal_bdt REAL NOT NULL,
  seasonal_adjustment_bdt REAL NOT NULL DEFAULT 0,
  delivery_charge_bdt REAL NOT NULL DEFAULT 0,
  chauffeur_fee_bdt REAL NOT NULL DEFAULT 0,
  discount_bdt REAL NOT NULL DEFAULT 0,
  coupon_code TEXT,
  late_fee_bdt REAL NOT NULL DEFAULT 0,
  rental_total_bdt REAL NOT NULL,
  security_deposit_bdt REAL NOT NULL DEFAULT 0,
  breakdown TEXT NOT NULL,
  is_locked INTEGER NOT NULL DEFAULT 0,
  locked_at TEXT,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);

CREATE TABLE IF NOT EXISTS payments (
  id TEXT PRIMARY KEY DEFAULT (lower(hex(randomblob(16)))),
  booking_id TEXT NOT NULL REFERENCES bookings(id) ON DELETE RESTRICT,
  customer_id TEXT NOT NULL REFERENCES customers(id) ON DELETE RESTRICT,
  payment_category TEXT NOT NULL,
  method TEXT NOT NULL,
  amount_bdt REAL NOT NULL CHECK (amount_bdt > 0),
  status TEXT NOT NULL DEFAULT 'completed',
  receipt_number TEXT UNIQUE NOT NULL,
  reference_number TEXT,
  notes TEXT,
  recorded_by TEXT REFERENCES profiles(id) ON DELETE SET NULL,
  paid_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);

CREATE TABLE IF NOT EXISTS payment_transactions (
  id TEXT PRIMARY KEY DEFAULT (lower(hex(randomblob(16)))),
  payment_id TEXT REFERENCES payments(id) ON DELETE CASCADE,
  booking_id TEXT NOT NULL REFERENCES bookings(id) ON DELETE CASCADE,
  provider TEXT NOT NULL,
  external_tx_id TEXT UNIQUE,
  idempotency_key TEXT UNIQUE,
  amount_bdt REAL NOT NULL,
  currency TEXT NOT NULL DEFAULT 'BDT',
  status TEXT NOT NULL,
  webhook_verified INTEGER NOT NULL DEFAULT 0,
  raw_payload TEXT NOT NULL DEFAULT '{}',
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);

CREATE TABLE IF NOT EXISTS refunds (
  id TEXT PRIMARY KEY DEFAULT (lower(hex(randomblob(16)))),
  payment_id TEXT NOT NULL REFERENCES payments(id) ON DELETE RESTRICT,
  booking_id TEXT NOT NULL REFERENCES bookings(id) ON DELETE RESTRICT,
  amount_bdt REAL NOT NULL CHECK (amount_bdt > 0),
  refund_type TEXT NOT NULL,
  method TEXT NOT NULL,
  reference_number TEXT,
  reason TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'completed',
  processed_by TEXT REFERENCES profiles(id) ON DELETE SET NULL,
  processed_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);

CREATE TABLE IF NOT EXISTS expenses (
  id TEXT PRIMARY KEY DEFAULT (lower(hex(randomblob(16)))),
  vehicle_id TEXT REFERENCES vehicles(id) ON DELETE SET NULL,
  category TEXT NOT NULL,
  title TEXT NOT NULL,
  amount_bdt REAL NOT NULL CHECK (amount_bdt >= 0),
  expense_date TEXT NOT NULL,
  vendor TEXT,
  receipt_url TEXT,
  notes TEXT,
  recorded_by TEXT REFERENCES profiles(id) ON DELETE SET NULL,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);

CREATE TABLE IF NOT EXISTS maintenance_records (
  id TEXT PRIMARY KEY DEFAULT (lower(hex(randomblob(16)))),
  vehicle_id TEXT NOT NULL REFERENCES vehicles(id) ON DELETE CASCADE,
  maintenance_type TEXT NOT NULL,
  title TEXT NOT NULL,
  description TEXT,
  start_datetime TEXT NOT NULL,
  end_datetime TEXT,
  is_completed INTEGER NOT NULL DEFAULT 0,
  cost_bdt REAL NOT NULL DEFAULT 0 CHECK (cost_bdt >= 0),
  odometer_km INTEGER,
  next_service_due_date TEXT,
  next_service_due_km INTEGER,
  availability_block_id TEXT REFERENCES vehicle_availability_blocks(id) ON DELETE SET NULL,
  expense_id TEXT REFERENCES expenses(id) ON DELETE SET NULL,
  workshop_name TEXT,
  created_by TEXT REFERENCES profiles(id) ON DELETE SET NULL,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);

CREATE TABLE IF NOT EXISTS notifications (
  id TEXT PRIMARY KEY DEFAULT (lower(hex(randomblob(16)))),
  event_type TEXT NOT NULL,
  title TEXT NOT NULL,
  body TEXT NOT NULL,
  deep_link TEXT NOT NULL,
  booking_id TEXT REFERENCES bookings(id) ON DELETE SET NULL,
  vehicle_id TEXT REFERENCES vehicles(id) ON DELETE SET NULL,
  recipient_profile_id TEXT REFERENCES profiles(id) ON DELETE CASCADE,
  is_read INTEGER NOT NULL DEFAULT 0,
  read_at TEXT,
  delivery_status TEXT NOT NULL DEFAULT 'pending',
  delivery_summary TEXT NOT NULL DEFAULT '{}',
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);

CREATE TABLE IF NOT EXISTS notification_devices (
  id TEXT PRIMARY KEY DEFAULT (lower(hex(randomblob(16)))),
  profile_id TEXT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  channel TEXT NOT NULL,
  device_label TEXT,
  platform TEXT,
  endpoint TEXT UNIQUE NOT NULL,
  subscription_json TEXT,
  fcm_token TEXT,
  is_active INTEGER NOT NULL DEFAULT 1,
  last_success_at TEXT,
  last_error TEXT,
  failure_count INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);

CREATE TABLE IF NOT EXISTS notification_preferences (
  id TEXT PRIMARY KEY DEFAULT (lower(hex(randomblob(16)))),
  profile_id TEXT UNIQUE NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  push_enabled INTEGER NOT NULL DEFAULT 1,
  email_enabled INTEGER NOT NULL DEFAULT 1,
  whatsapp_enabled INTEGER NOT NULL DEFAULT 0,
  sms_enabled INTEGER NOT NULL DEFAULT 0,
  notify_new_booking INTEGER NOT NULL DEFAULT 1,
  notify_booking_status INTEGER NOT NULL DEFAULT 1,
  notify_payment INTEGER NOT NULL DEFAULT 1,
  notify_overdue_return INTEGER NOT NULL DEFAULT 1,
  notify_maintenance INTEGER NOT NULL DEFAULT 1,
  notify_availability INTEGER NOT NULL DEFAULT 1,
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);

CREATE TABLE IF NOT EXISTS notification_deliveries (
  id TEXT PRIMARY KEY DEFAULT (lower(hex(randomblob(16)))),
  notification_id TEXT NOT NULL REFERENCES notifications(id) ON DELETE CASCADE,
  device_id TEXT REFERENCES notification_devices(id) ON DELETE SET NULL,
  provider TEXT NOT NULL,
  status TEXT NOT NULL,
  provider_message_id TEXT,
  error_message TEXT,
  attempt_count INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);

CREATE TABLE IF NOT EXISTS website_content (
  id TEXT PRIMARY KEY DEFAULT (lower(hex(randomblob(16)))),
  section_key TEXT UNIQUE NOT NULL,
  content_en TEXT NOT NULL DEFAULT '{}',
  content_bn TEXT NOT NULL DEFAULT '{}',
  updated_by TEXT REFERENCES profiles(id) ON DELETE SET NULL,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);

CREATE TABLE IF NOT EXISTS audit_logs (
  id TEXT PRIMARY KEY DEFAULT (lower(hex(randomblob(16)))),
  actor_id TEXT REFERENCES profiles(id) ON DELETE SET NULL,
  actor_email TEXT,
  actor_type TEXT NOT NULL,
  action TEXT NOT NULL,
  entity_type TEXT NOT NULL,
  entity_id TEXT,
  ip_address TEXT,
  user_agent TEXT,
  before_state TEXT,
  after_state TEXT,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);

CREATE TABLE IF NOT EXISTS rental_agreements (
  id TEXT PRIMARY KEY DEFAULT (lower(hex(randomblob(16)))),
  booking_id TEXT UNIQUE NOT NULL REFERENCES bookings(id) ON DELETE CASCADE,
  agreement_number TEXT UNIQUE NOT NULL,
  terms_version TEXT NOT NULL DEFAULT '1.0',
  terms_snapshot_en TEXT NOT NULL,
  terms_snapshot_bn TEXT NOT NULL,
  accepted_by_customer INTEGER NOT NULL DEFAULT 0,
  accepted_at TEXT,
  signed_by_admin TEXT REFERENCES profiles(id) ON DELETE SET NULL,
  signed_at TEXT,
  pdf_url TEXT,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);

CREATE TABLE IF NOT EXISTS vehicle_inspections (
  id TEXT PRIMARY KEY DEFAULT (lower(hex(randomblob(16)))),
  booking_id TEXT NOT NULL REFERENCES bookings(id) ON DELETE CASCADE,
  vehicle_id TEXT NOT NULL REFERENCES vehicles(id) ON DELETE CASCADE,
  inspection_stage TEXT NOT NULL,
  odometer_km INTEGER,
  fuel_level_percent INTEGER,
  exterior_condition TEXT,
  interior_condition TEXT,
  checklist TEXT NOT NULL DEFAULT '{}',
  damage_notes TEXT,
  photo_urls TEXT NOT NULL DEFAULT '[]',
  inspected_by TEXT REFERENCES profiles(id) ON DELETE SET NULL,
  inspected_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);

CREATE TABLE IF NOT EXISTS media_assets (
  id TEXT PRIMARY KEY,
  content_type TEXT NOT NULL,
  data_base64 TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);

-- Database-Level Overlap Prevention Triggers in SQLite / Cloudflare D1
CREATE TRIGGER IF NOT EXISTS trg_bookings_prevent_overlap_insert
BEFORE INSERT ON bookings
FOR EACH ROW
WHEN (NEW.status IN ('approved', 'confirmed', 'active') OR (NEW.status IN ('pending', 'under_review') AND NEW.hold_active = 1))
BEGIN
  SELECT RAISE(ABORT, 'SHRABON_UNAVAILABLE:Vehicle was just reserved by a concurrent booking or active hold.')
  WHERE EXISTS (
    SELECT 1 FROM bookings b
    WHERE b.vehicle_id = NEW.vehicle_id
      AND (
        b.status IN ('approved', 'confirmed', 'active')
        OR (b.status IN ('pending', 'under_review') AND b.hold_active = 1 AND (b.hold_expires_at IS NULL OR b.hold_expires_at > strftime('%Y-%m-%dT%H:%M:%fZ','now')))
      )
      AND b.pickup_datetime < NEW.effective_return_datetime
      AND b.effective_return_datetime > NEW.pickup_datetime
  );
END;

CREATE TRIGGER IF NOT EXISTS trg_bookings_prevent_overlap_update
BEFORE UPDATE OF status, hold_active, pickup_datetime, effective_return_datetime, vehicle_id ON bookings
FOR EACH ROW
WHEN (NEW.status IN ('approved', 'confirmed', 'active') OR (NEW.status IN ('pending', 'under_review') AND NEW.hold_active = 1))
BEGIN
  SELECT RAISE(ABORT, 'SHRABON_UNAVAILABLE:Another confirmed booking or hold overlaps this vehicle interval.')
  WHERE EXISTS (
    SELECT 1 FROM bookings b
    WHERE b.vehicle_id = NEW.vehicle_id
      AND b.id <> NEW.id
      AND (
        b.status IN ('approved', 'confirmed', 'active')
        OR (b.status IN ('pending', 'under_review') AND b.hold_active = 1 AND (b.hold_expires_at IS NULL OR b.hold_expires_at > strftime('%Y-%m-%dT%H:%M:%fZ','now')))
      )
      AND b.pickup_datetime < NEW.effective_return_datetime
      AND b.effective_return_datetime > NEW.pickup_datetime
  );
END;

CREATE TRIGGER IF NOT EXISTS trg_vehicle_blocks_no_confirmed_overwrite
BEFORE INSERT ON vehicle_availability_blocks
FOR EACH ROW
WHEN NEW.is_active = 1
BEGIN
  SELECT RAISE(ABORT, 'SHRABON_BOOKING_CONFLICT:Cannot block vehicle during an approved, confirmed, or active booking.')
  WHERE EXISTS (
    SELECT 1 FROM bookings b
    WHERE b.vehicle_id = NEW.vehicle_id
      AND b.status IN ('approved', 'confirmed', 'active')
      AND b.pickup_datetime < COALESCE(CASE WHEN NEW.is_indefinite = 1 THEN '9999-12-31T23:59:59Z' ELSE NEW.end_datetime END, '9999-12-31T23:59:59Z')
      AND b.effective_return_datetime > NEW.start_datetime
  );
END;

CREATE TRIGGER IF NOT EXISTS trg_fleet_blocks_no_confirmed_overwrite
BEFORE INSERT ON fleet_availability_blocks
FOR EACH ROW
WHEN NEW.is_active = 1
BEGIN
  SELECT RAISE(ABORT, 'SHRABON_BOOKING_CONFLICT:Fleet block conflicts with an approved, confirmed, or active booking.')
  WHERE EXISTS (
    SELECT 1 FROM bookings b
    WHERE b.status IN ('approved', 'confirmed', 'active')
      AND b.pickup_datetime < COALESCE(CASE WHEN NEW.is_indefinite = 1 THEN '9999-12-31T23:59:59Z' ELSE NEW.end_datetime END, '9999-12-31T23:59:59Z')
      AND b.effective_return_datetime > NEW.start_datetime
  );
END;

CREATE INDEX IF NOT EXISTS idx_d1_vehicles_status ON vehicles (operational_status, is_featured, featured_order);
CREATE INDEX IF NOT EXISTS idx_d1_bookings_vehicle ON bookings (vehicle_id, status, pickup_datetime, effective_return_datetime);
CREATE INDEX IF NOT EXISTS idx_d1_vab_vehicle ON vehicle_availability_blocks (vehicle_id, is_active, start_datetime);
CREATE INDEX IF NOT EXISTS idx_d1_fab_active ON fleet_availability_blocks (is_active, start_datetime);
