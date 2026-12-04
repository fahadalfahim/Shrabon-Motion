-- ==============================================================================
-- Shrabon Motion — 003 Row Level Security (RLS) & Access Policies
-- ==============================================================================

-- Ensure auth.uid() exists in non-Supabase PostgreSQL environments (no-op on Supabase)
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_namespace WHERE nspname = 'auth') THEN
    CREATE SCHEMA auth;
    CREATE OR REPLACE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS $f$
      SELECT NULLIF(current_setting('request.jwt.claim.sub', true), '')::uuid;
    $f$;
  END IF;
END;
$$;

-- Helper: Verify authenticated admin/staff profile exists and is active
CREATE OR REPLACE FUNCTION is_active_staff()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
AS $$
  SELECT EXISTS (
    SELECT 1 FROM profiles
    WHERE id = auth.uid()
      AND is_active = true
  );
$$;

-- Enable RLS across all tables
ALTER TABLE staff_roles ENABLE ROW LEVEL SECURITY;
ALTER TABLE role_permissions ENABLE ROW LEVEL SECURITY;
ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE vehicles ENABLE ROW LEVEL SECURITY;
ALTER TABLE vehicle_images ENABLE ROW LEVEL SECURITY;
ALTER TABLE vehicle_documents ENABLE ROW LEVEL SECURITY;
ALTER TABLE vehicle_availability_blocks ENABLE ROW LEVEL SECURITY;
ALTER TABLE fleet_availability_blocks ENABLE ROW LEVEL SECURITY;
ALTER TABLE customers ENABLE ROW LEVEL SECURITY;
ALTER TABLE pricing_rules ENABLE ROW LEVEL SECURITY;
ALTER TABLE coupons ENABLE ROW LEVEL SECURITY;
ALTER TABLE bookings ENABLE ROW LEVEL SECURITY;
ALTER TABLE booking_status_history ENABLE ROW LEVEL SECURITY;
ALTER TABLE booking_price_snapshots ENABLE ROW LEVEL SECURITY;
ALTER TABLE payments ENABLE ROW LEVEL SECURITY;
ALTER TABLE payment_transactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE refunds ENABLE ROW LEVEL SECURITY;
ALTER TABLE expenses ENABLE ROW LEVEL SECURITY;
ALTER TABLE maintenance_records ENABLE ROW LEVEL SECURITY;
ALTER TABLE notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE notification_devices ENABLE ROW LEVEL SECURITY;
ALTER TABLE notification_preferences ENABLE ROW LEVEL SECURITY;
ALTER TABLE notification_deliveries ENABLE ROW LEVEL SECURITY;
ALTER TABLE website_content ENABLE ROW LEVEL SECURITY;
ALTER TABLE audit_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE rental_agreements ENABLE ROW LEVEL SECURITY;
ALTER TABLE vehicle_inspections ENABLE ROW LEVEL SECURITY;

-- Public read-only catalog & CMS policies (never exposes personal/admin tables)
DROP POLICY IF EXISTS public_read_vehicles ON vehicles;
CREATE POLICY public_read_vehicles ON vehicles
  FOR SELECT USING (operational_status <> 'archived');

DROP POLICY IF EXISTS public_read_vehicle_images ON vehicle_images;
CREATE POLICY public_read_vehicle_images ON vehicle_images
  FOR SELECT USING (true);

DROP POLICY IF EXISTS public_read_pricing_rules ON pricing_rules;
CREATE POLICY public_read_pricing_rules ON pricing_rules
  FOR SELECT USING (is_active = true);

DROP POLICY IF EXISTS public_read_website_content ON website_content;
CREATE POLICY public_read_website_content ON website_content
  FOR SELECT USING (section_key NOT IN ('booking_settings', 'availability_settings'));

-- Active Staff full operational access (fine-grained RBAC enforced in Server Actions / API)
DO $$
DECLARE
  tbl text;
BEGIN
  FOREACH tbl IN ARRAY ARRAY[
    'staff_roles', 'role_permissions', 'profiles', 'vehicles', 'vehicle_images',
    'vehicle_documents', 'vehicle_availability_blocks', 'fleet_availability_blocks',
    'customers', 'pricing_rules', 'coupons', 'bookings', 'booking_status_history',
    'booking_price_snapshots', 'payments', 'payment_transactions', 'refunds',
    'expenses', 'maintenance_records', 'notifications', 'notification_devices',
    'notification_preferences', 'notification_deliveries', 'website_content',
    'audit_logs', 'rental_agreements', 'vehicle_inspections'
  ]
  LOOP
    EXECUTE format('DROP POLICY IF EXISTS staff_all_%I ON %I;', tbl, tbl);
    EXECUTE format(
      'CREATE POLICY staff_all_%I ON %I FOR ALL USING (is_active_staff()) WITH CHECK (is_active_staff());',
      tbl, tbl
    );
  END LOOP;
END;
$$;
