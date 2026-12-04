-- ==============================================================================
-- Shrabon Motion — 001 Initial Normalized PostgreSQL Schema
-- ==============================================================================

CREATE EXTENSION IF NOT EXISTS pgcrypto;
CREATE EXTENSION IF NOT EXISTS btree_gist;

-- 1. Staff Roles & RBAC Permissions
CREATE TABLE IF NOT EXISTS staff_roles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug text UNIQUE NOT NULL,
  name text NOT NULL,
  description text,
  is_system boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS role_permissions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  role_id uuid NOT NULL REFERENCES staff_roles(id) ON DELETE CASCADE,
  permission text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (role_id, permission)
);

-- 2. Admin & Staff Profiles
CREATE TABLE IF NOT EXISTS profiles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  email text UNIQUE NOT NULL,
  full_name text NOT NULL,
  phone text,
  avatar_url text,
  role_id uuid NOT NULL REFERENCES staff_roles(id) ON DELETE RESTRICT,
  password_hash text,
  is_active boolean NOT NULL DEFAULT true,
  last_login_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- 3. Vehicles & Media & Compliance Documents
CREATE TABLE IF NOT EXISTS vehicles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug text UNIQUE NOT NULL,
  name_en text NOT NULL,
  name_bn text NOT NULL,
  brand text NOT NULL,
  model text NOT NULL,
  year integer NOT NULL CHECK (year >= 1995 AND year <= 2100),
  category text NOT NULL CHECK (category IN ('sedan', 'suv', 'mpv', 'luxury', 'compact', 'microbus')),
  registration_number text UNIQUE NOT NULL,
  color_en text,
  color_bn text,
  transmission text NOT NULL CHECK (transmission IN ('automatic', 'manual', 'cvt')),
  fuel_type text NOT NULL CHECK (fuel_type IN ('hybrid', 'petrol', 'octane', 'diesel', 'cng', 'ev')),
  seats integer NOT NULL DEFAULT 4 CHECK (seats >= 1 AND seats <= 30),
  luggage_capacity integer NOT NULL DEFAULT 2 CHECK (luggage_capacity >= 0),
  mileage_limit_km_per_day integer,
  base_daily_rate_bdt numeric(12,2) NOT NULL CHECK (base_daily_rate_bdt >= 0),
  weekly_rate_bdt numeric(12,2) CHECK (weekly_rate_bdt IS NULL OR weekly_rate_bdt >= 0),
  monthly_rate_bdt numeric(12,2) CHECK (monthly_rate_bdt IS NULL OR monthly_rate_bdt >= 0),
  extra_day_rate_bdt numeric(12,2) CHECK (extra_day_rate_bdt IS NULL OR extra_day_rate_bdt >= 0),
  extra_hour_rate_bdt numeric(12,2) CHECK (extra_hour_rate_bdt IS NULL OR extra_hour_rate_bdt >= 0),
  security_deposit_bdt numeric(12,2) NOT NULL DEFAULT 0 CHECK (security_deposit_bdt >= 0),
  delivery_charge_bdt numeric(12,2) NOT NULL DEFAULT 0 CHECK (delivery_charge_bdt >= 0),
  late_fee_per_hour_bdt numeric(12,2) NOT NULL DEFAULT 0 CHECK (late_fee_per_hour_bdt >= 0),
  chauffeur_available boolean NOT NULL DEFAULT true,
  self_drive_available boolean NOT NULL DEFAULT false,
  operational_status text NOT NULL DEFAULT 'available' CHECK (operational_status IN ('available', 'maintenance', 'archived')),
  is_featured boolean NOT NULL DEFAULT false,
  featured_order integer NOT NULL DEFAULT 0,
  description_en text,
  description_bn text,
  terms_en text,
  terms_bn text,
  features_en jsonb NOT NULL DEFAULT '[]'::jsonb,
  features_bn jsonb NOT NULL DEFAULT '[]'::jsonb,
  specs jsonb NOT NULL DEFAULT '{}'::jsonb,
  insurance_expiry date,
  registration_expiry date,
  fitness_expiry date,
  archived_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS vehicle_images (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  vehicle_id uuid NOT NULL REFERENCES vehicles(id) ON DELETE CASCADE,
  url text NOT NULL,
  storage_path text,
  alt_en text,
  alt_bn text,
  is_primary boolean NOT NULL DEFAULT false,
  sort_order integer NOT NULL DEFAULT 0,
  width integer,
  height integer,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS vehicle_documents (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  vehicle_id uuid NOT NULL REFERENCES vehicles(id) ON DELETE CASCADE,
  document_type text NOT NULL CHECK (document_type IN ('registration', 'insurance', 'fitness', 'tax_token', 'route_permit', 'other')),
  document_number text,
  file_url text,
  storage_path text,
  issued_date date,
  expiry_date date,
  notes text,
  uploaded_by uuid REFERENCES profiles(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- 4. Independent Vehicle & Global Fleet Availability Blocks
CREATE TABLE IF NOT EXISTS vehicle_availability_blocks (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  vehicle_id uuid NOT NULL REFERENCES vehicles(id) ON DELETE CASCADE,
  start_datetime timestamptz NOT NULL,
  end_datetime timestamptz,
  is_indefinite boolean NOT NULL DEFAULT false,
  block_type text NOT NULL CHECK (block_type IN ('manual_block', 'maintenance', 'unavailable_until', 'reserved_offline')),
  reason text NOT NULL,
  is_active boolean NOT NULL DEFAULT true,
  created_by uuid REFERENCES profiles(id) ON DELETE SET NULL,
  released_by uuid REFERENCES profiles(id) ON DELETE SET NULL,
  released_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CHECK (is_indefinite = true OR (end_datetime IS NOT NULL AND end_datetime > start_datetime))
);

CREATE TABLE IF NOT EXISTS fleet_availability_blocks (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  start_datetime timestamptz NOT NULL,
  end_datetime timestamptz,
  is_indefinite boolean NOT NULL DEFAULT false,
  block_type text NOT NULL DEFAULT 'fleet_shutdown' CHECK (block_type IN ('fleet_shutdown', 'holiday', 'emergency', 'maintenance')),
  reason text NOT NULL,
  is_active boolean NOT NULL DEFAULT true,
  created_by uuid REFERENCES profiles(id) ON DELETE SET NULL,
  released_by uuid REFERENCES profiles(id) ON DELETE SET NULL,
  released_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CHECK (is_indefinite = true OR (end_datetime IS NOT NULL AND end_datetime > start_datetime))
);

-- 5. Guest Customers (No Login Credentials)
CREATE TABLE IF NOT EXISTS customers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  full_name text NOT NULL,
  phone text NOT NULL,
  phone_normalized text UNIQUE NOT NULL,
  email text,
  nid_or_passport text,
  driving_license_number text,
  address text,
  notes text,
  is_archived boolean NOT NULL DEFAULT false,
  archived_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- 6. Pricing Rules & Coupons
CREATE TABLE IF NOT EXISTS pricing_rules (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  vehicle_id uuid REFERENCES vehicles(id) ON DELETE CASCADE,
  name_en text NOT NULL,
  name_bn text NOT NULL,
  rule_type text NOT NULL CHECK (rule_type IN ('seasonal', 'weekend', 'duration_discount', 'surcharge')),
  multiplier numeric(6,4) NOT NULL DEFAULT 1.0000 CHECK (multiplier > 0),
  flat_adjustment_bdt numeric(12,2) NOT NULL DEFAULT 0,
  min_days integer,
  max_days integer,
  start_date timestamptz,
  end_date timestamptz,
  is_active boolean NOT NULL DEFAULT true,
  priority integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS coupons (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  code text UNIQUE NOT NULL,
  description_en text,
  description_bn text,
  discount_type text NOT NULL CHECK (discount_type IN ('percentage', 'fixed')),
  discount_value numeric(12,2) NOT NULL CHECK (discount_value > 0),
  min_order_bdt numeric(12,2) NOT NULL DEFAULT 0,
  max_discount_bdt numeric(12,2),
  usage_limit integer,
  used_count integer NOT NULL DEFAULT 0,
  valid_from timestamptz,
  valid_until timestamptz,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- 7. Bookings + Database-Level Overlap Exclusion Constraint
CREATE TABLE IF NOT EXISTS bookings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  booking_code text UNIQUE NOT NULL,
  tracking_token_hash text UNIQUE NOT NULL,
  vehicle_id uuid NOT NULL REFERENCES vehicles(id) ON DELETE RESTRICT,
  customer_id uuid NOT NULL REFERENCES customers(id) ON DELETE RESTRICT,
  status text NOT NULL DEFAULT 'pending' CHECK (
    status IN ('pending', 'under_review', 'approved', 'confirmed', 'active', 'completed', 'rejected', 'cancelled')
  ),
  pickup_datetime timestamptz NOT NULL,
  return_datetime timestamptz NOT NULL,
  effective_return_datetime timestamptz NOT NULL,
  actual_return_datetime timestamptz,
  pickup_location text NOT NULL,
  dropoff_location text,
  delivery_preference text NOT NULL DEFAULT 'pickup_hub' CHECK (
    delivery_preference IN ('pickup_hub', 'dhaka_delivery', 'airport_pickup', 'chauffeur_included')
  ),
  drive_mode text NOT NULL DEFAULT 'with_driver' CHECK (drive_mode IN ('with_driver', 'self_drive')),
  customer_name text NOT NULL,
  customer_phone text NOT NULL,
  customer_email text,
  driving_license_details text,
  customer_notes text,
  admin_notes text,
  cancellation_reason text,
  rejection_reason text,
  coupon_code text,
  hold_active boolean NOT NULL DEFAULT false,
  hold_expires_at timestamptz,
  hold_extended_count integer NOT NULL DEFAULT 0,
  hold_released_at timestamptz,
  estimated_total_bdt numeric(12,2) NOT NULL CHECK (estimated_total_bdt >= 0),
  final_total_bdt numeric(12,2) NOT NULL CHECK (final_total_bdt >= 0),
  security_deposit_bdt numeric(12,2) NOT NULL DEFAULT 0 CHECK (security_deposit_bdt >= 0),
  paid_rental_bdt numeric(12,2) NOT NULL DEFAULT 0 CHECK (paid_rental_bdt >= 0),
  paid_deposit_bdt numeric(12,2) NOT NULL DEFAULT 0 CHECK (paid_deposit_bdt >= 0),
  late_fee_bdt numeric(12,2) NOT NULL DEFAULT 0 CHECK (late_fee_bdt >= 0),
  assigned_staff_id uuid REFERENCES profiles(id) ON DELETE SET NULL,
  confirmed_at timestamptz,
  started_at timestamptz,
  completed_at timestamptz,
  cancelled_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CHECK (return_datetime > pickup_datetime),
  CHECK (effective_return_datetime >= return_datetime),
  CONSTRAINT no_overlapping_committed_bookings_or_active_holds
    EXCLUDE USING gist (
      vehicle_id WITH =,
      tstzrange(pickup_datetime, effective_return_datetime, '[)') WITH &&
    )
    WHERE (
      status IN ('approved', 'confirmed', 'active')
      OR (status IN ('pending', 'under_review') AND hold_active = true)
    )
);

CREATE TABLE IF NOT EXISTS booking_status_history (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  booking_id uuid NOT NULL REFERENCES bookings(id) ON DELETE CASCADE,
  from_status text,
  to_status text NOT NULL,
  changed_by uuid REFERENCES profiles(id) ON DELETE SET NULL,
  actor_type text NOT NULL DEFAULT 'admin' CHECK (actor_type IN ('customer', 'admin', 'system')),
  reason text,
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS booking_price_snapshots (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  booking_id uuid UNIQUE NOT NULL REFERENCES bookings(id) ON DELETE CASCADE,
  pricing_tier text NOT NULL,
  duration_hours numeric(10,2) NOT NULL,
  duration_days integer NOT NULL,
  extra_days integer NOT NULL DEFAULT 0,
  extra_hours integer NOT NULL DEFAULT 0,
  base_rate_bdt numeric(12,2) NOT NULL,
  base_subtotal_bdt numeric(12,2) NOT NULL,
  seasonal_adjustment_bdt numeric(12,2) NOT NULL DEFAULT 0,
  delivery_charge_bdt numeric(12,2) NOT NULL DEFAULT 0,
  chauffeur_fee_bdt numeric(12,2) NOT NULL DEFAULT 0,
  discount_bdt numeric(12,2) NOT NULL DEFAULT 0,
  coupon_code text,
  late_fee_bdt numeric(12,2) NOT NULL DEFAULT 0,
  rental_total_bdt numeric(12,2) NOT NULL,
  security_deposit_bdt numeric(12,2) NOT NULL DEFAULT 0,
  breakdown jsonb NOT NULL,
  is_locked boolean NOT NULL DEFAULT false,
  locked_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- 8. Payments, Gateway Transactions & Refunds
CREATE TABLE IF NOT EXISTS payments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  booking_id uuid NOT NULL REFERENCES bookings(id) ON DELETE RESTRICT,
  customer_id uuid NOT NULL REFERENCES customers(id) ON DELETE RESTRICT,
  payment_category text NOT NULL CHECK (payment_category IN ('rental', 'security_deposit', 'late_fee', 'damage_charge')),
  method text NOT NULL CHECK (method IN ('cash', 'bkash', 'nagad', 'bank_transfer', 'sslcommerz', 'card')),
  amount_bdt numeric(12,2) NOT NULL CHECK (amount_bdt > 0),
  status text NOT NULL DEFAULT 'completed' CHECK (status IN ('pending', 'completed', 'failed', 'refunded', 'partially_refunded')),
  receipt_number text UNIQUE NOT NULL,
  reference_number text,
  notes text,
  recorded_by uuid REFERENCES profiles(id) ON DELETE SET NULL,
  paid_at timestamptz NOT NULL DEFAULT now(),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS payment_transactions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  payment_id uuid REFERENCES payments(id) ON DELETE CASCADE,
  booking_id uuid NOT NULL REFERENCES bookings(id) ON DELETE CASCADE,
  provider text NOT NULL,
  external_tx_id text UNIQUE,
  idempotency_key text UNIQUE,
  amount_bdt numeric(12,2) NOT NULL,
  currency text NOT NULL DEFAULT 'BDT',
  status text NOT NULL,
  webhook_verified boolean NOT NULL DEFAULT false,
  raw_payload jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS refunds (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  payment_id uuid NOT NULL REFERENCES payments(id) ON DELETE RESTRICT,
  booking_id uuid NOT NULL REFERENCES bookings(id) ON DELETE RESTRICT,
  amount_bdt numeric(12,2) NOT NULL CHECK (amount_bdt > 0),
  refund_type text NOT NULL CHECK (refund_type IN ('security_deposit_return', 'booking_cancellation', 'overpayment', 'adjustment')),
  method text NOT NULL CHECK (method IN ('cash', 'bkash', 'nagad', 'bank_transfer', 'sslcommerz', 'card')),
  reference_number text,
  reason text NOT NULL,
  status text NOT NULL DEFAULT 'completed' CHECK (status IN ('pending', 'completed', 'failed')),
  processed_by uuid REFERENCES profiles(id) ON DELETE SET NULL,
  processed_at timestamptz NOT NULL DEFAULT now(),
  created_at timestamptz NOT NULL DEFAULT now()
);

-- 9. Expenses & Vehicle Maintenance
CREATE TABLE IF NOT EXISTS expenses (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  vehicle_id uuid REFERENCES vehicles(id) ON DELETE SET NULL,
  category text NOT NULL CHECK (category IN ('fuel', 'repairs', 'servicing', 'cleaning', 'insurance', 'registration', 'driver_cost', 'other')),
  title text NOT NULL,
  amount_bdt numeric(12,2) NOT NULL CHECK (amount_bdt >= 0),
  expense_date date NOT NULL,
  vendor text,
  receipt_url text,
  notes text,
  recorded_by uuid REFERENCES profiles(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS maintenance_records (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  vehicle_id uuid NOT NULL REFERENCES vehicles(id) ON DELETE CASCADE,
  maintenance_type text NOT NULL CHECK (maintenance_type IN ('scheduled_service', 'unscheduled_repair', 'inspection', 'tire_brake', 'bodywork')),
  title text NOT NULL,
  description text,
  start_datetime timestamptz NOT NULL,
  end_datetime timestamptz,
  is_completed boolean NOT NULL DEFAULT false,
  cost_bdt numeric(12,2) NOT NULL DEFAULT 0 CHECK (cost_bdt >= 0),
  odometer_km integer,
  next_service_due_date date,
  next_service_due_km integer,
  availability_block_id uuid REFERENCES vehicle_availability_blocks(id) ON DELETE SET NULL,
  expense_id uuid REFERENCES expenses(id) ON DELETE SET NULL,
  workshop_name text,
  created_by uuid REFERENCES profiles(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- 10. Notifications, Admin Push Devices & Preferences
CREATE TABLE IF NOT EXISTS notifications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  event_type text NOT NULL,
  title text NOT NULL,
  body text NOT NULL,
  deep_link text NOT NULL,
  booking_id uuid REFERENCES bookings(id) ON DELETE SET NULL,
  vehicle_id uuid REFERENCES vehicles(id) ON DELETE SET NULL,
  recipient_profile_id uuid REFERENCES profiles(id) ON DELETE CASCADE,
  is_read boolean NOT NULL DEFAULT false,
  read_at timestamptz,
  delivery_status text NOT NULL DEFAULT 'pending' CHECK (delivery_status IN ('pending', 'sent', 'partial', 'failed', 'unconfigured')),
  delivery_summary jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS notification_devices (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  profile_id uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  channel text NOT NULL CHECK (channel IN ('web_push', 'fcm', 'onesignal')),
  device_label text,
  platform text,
  endpoint text UNIQUE NOT NULL,
  subscription_json jsonb,
  fcm_token text,
  is_active boolean NOT NULL DEFAULT true,
  last_success_at timestamptz,
  last_error text,
  failure_count integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS notification_preferences (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  profile_id uuid UNIQUE NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  push_enabled boolean NOT NULL DEFAULT true,
  email_enabled boolean NOT NULL DEFAULT true,
  whatsapp_enabled boolean NOT NULL DEFAULT false,
  sms_enabled boolean NOT NULL DEFAULT false,
  notify_new_booking boolean NOT NULL DEFAULT true,
  notify_booking_status boolean NOT NULL DEFAULT true,
  notify_payment boolean NOT NULL DEFAULT true,
  notify_overdue_return boolean NOT NULL DEFAULT true,
  notify_maintenance boolean NOT NULL DEFAULT true,
  notify_availability boolean NOT NULL DEFAULT true,
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS notification_deliveries (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  notification_id uuid NOT NULL REFERENCES notifications(id) ON DELETE CASCADE,
  device_id uuid REFERENCES notification_devices(id) ON DELETE SET NULL,
  provider text NOT NULL,
  status text NOT NULL CHECK (status IN ('sent', 'failed', 'skipped_unconfigured', 'expired')),
  provider_message_id text,
  error_message text,
  attempt_count integer NOT NULL DEFAULT 1,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- 11. Website CMS Content, Agreements, Inspections & Audit Logs
CREATE TABLE IF NOT EXISTS website_content (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  section_key text UNIQUE NOT NULL,
  content_en jsonb NOT NULL DEFAULT '{}'::jsonb,
  content_bn jsonb NOT NULL DEFAULT '{}'::jsonb,
  updated_by uuid REFERENCES profiles(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS audit_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_id uuid REFERENCES profiles(id) ON DELETE SET NULL,
  actor_email text,
  actor_type text NOT NULL CHECK (actor_type IN ('admin', 'staff', 'system', 'guest', 'webhook')),
  action text NOT NULL,
  entity_type text NOT NULL,
  entity_id text,
  ip_address text,
  user_agent text,
  before_state jsonb,
  after_state jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS rental_agreements (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  booking_id uuid UNIQUE NOT NULL REFERENCES bookings(id) ON DELETE CASCADE,
  agreement_number text UNIQUE NOT NULL,
  terms_version text NOT NULL DEFAULT '1.0',
  terms_snapshot_en text NOT NULL,
  terms_snapshot_bn text NOT NULL,
  accepted_by_customer boolean NOT NULL DEFAULT false,
  accepted_at timestamptz,
  signed_by_admin uuid REFERENCES profiles(id) ON DELETE SET NULL,
  signed_at timestamptz,
  pdf_url text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS vehicle_inspections (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  booking_id uuid NOT NULL REFERENCES bookings(id) ON DELETE CASCADE,
  vehicle_id uuid NOT NULL REFERENCES vehicles(id) ON DELETE CASCADE,
  inspection_stage text NOT NULL CHECK (inspection_stage IN ('pre_handover', 'post_return')),
  odometer_km integer,
  fuel_level_percent integer CHECK (fuel_level_percent IS NULL OR (fuel_level_percent BETWEEN 0 AND 100)),
  exterior_condition text,
  interior_condition text,
  checklist jsonb NOT NULL DEFAULT '{}'::jsonb,
  damage_notes text,
  photo_urls jsonb NOT NULL DEFAULT '[]'::jsonb,
  inspected_by uuid REFERENCES profiles(id) ON DELETE SET NULL,
  inspected_at timestamptz NOT NULL DEFAULT now(),
  created_at timestamptz NOT NULL DEFAULT now()
);

-- ==============================================================================
-- Performance & Lookup Indexes
-- ==============================================================================
CREATE INDEX IF NOT EXISTS idx_vehicles_operational_featured ON vehicles (operational_status, is_featured, featured_order);
CREATE INDEX IF NOT EXISTS idx_vehicle_images_vehicle ON vehicle_images (vehicle_id, sort_order);
CREATE INDEX IF NOT EXISTS idx_vab_vehicle_active ON vehicle_availability_blocks (vehicle_id, is_active, start_datetime, end_datetime);
CREATE INDEX IF NOT EXISTS idx_fab_active ON fleet_availability_blocks (is_active, start_datetime, end_datetime);
CREATE INDEX IF NOT EXISTS idx_bookings_vehicle_dates ON bookings (vehicle_id, status, pickup_datetime, effective_return_datetime);
CREATE INDEX IF NOT EXISTS idx_bookings_status_created ON bookings (status, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_bookings_customer ON bookings (customer_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_bookings_hold_expiry ON bookings (hold_active, hold_expires_at) WHERE hold_active = true;
CREATE INDEX IF NOT EXISTS idx_payments_booking ON payments (booking_id, payment_category, status);
CREATE INDEX IF NOT EXISTS idx_expenses_vehicle_date ON expenses (vehicle_id, expense_date DESC);
CREATE INDEX IF NOT EXISTS idx_maintenance_vehicle ON maintenance_records (vehicle_id, is_completed, start_datetime);
CREATE INDEX IF NOT EXISTS idx_notifications_recipient ON notifications (recipient_profile_id, is_read, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_audit_logs_entity ON audit_logs (entity_type, entity_id, created_at DESC);
