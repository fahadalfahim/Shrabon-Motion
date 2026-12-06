-- Booking and staff operations run through the application server's permission checks.
DO $$
DECLARE
  operation regprocedure;
  browser_role text;
  policy_row record;
BEGIN
  FOR operation IN
    SELECT p.oid::regprocedure FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
    WHERE n.nspname = 'public' AND p.proname IN (
      'expire_pending_holds', 'check_vehicle_availability', 'create_guest_booking_atomic',
      'transition_booking_status_atomic', 'create_vehicle_block_atomic',
      'create_fleet_block_atomic', 'record_payment_atomic'
    )
  LOOP
    EXECUTE format('REVOKE EXECUTE ON FUNCTION %s FROM PUBLIC', operation);
    FOREACH browser_role IN ARRAY ARRAY['anon', 'authenticated']
    LOOP
      IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = browser_role) THEN
        EXECUTE format('REVOKE EXECUTE ON FUNCTION %s FROM %I', operation, browser_role);
      END IF;
    END LOOP;
    EXECUTE format('ALTER FUNCTION %s SET search_path TO pg_catalog, public, pg_temp', operation);
  END LOOP;

  FOR policy_row IN
    SELECT tablename, policyname FROM pg_policies WHERE schemaname = 'public'
      AND policyname = 'staff_all_' || tablename
  LOOP
    EXECUTE format('ALTER POLICY %I ON public.%I TO CURRENT_USER', policy_row.policyname, policy_row.tablename);
  END LOOP;
END;
$$;
