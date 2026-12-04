-- ==============================================================================
-- Shrabon Motion — 002 Availability Engine, Triggers & Concurrency-Safe RPCs
-- Half-open interval convention: [pickup_datetime, effective_return_datetime)
-- ==============================================================================

-- 1. Automatic updated_at trigger
CREATE OR REPLACE FUNCTION set_updated_at()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

DO $$
DECLARE
  tbl text;
BEGIN
  FOREACH tbl IN ARRAY ARRAY[
    'staff_roles', 'profiles', 'vehicles', 'vehicle_documents',
    'vehicle_availability_blocks', 'fleet_availability_blocks',
    'customers', 'pricing_rules', 'coupons', 'bookings', 'payments',
    'expenses', 'maintenance_records', 'notification_devices',
    'notification_preferences', 'website_content', 'rental_agreements'
  ]
  LOOP
    EXECUTE format('DROP TRIGGER IF EXISTS trg_%I_updated_at ON %I;', tbl, tbl);
    EXECUTE format(
      'CREATE TRIGGER trg_%I_updated_at BEFORE UPDATE ON %I FOR EACH ROW EXECUTE FUNCTION set_updated_at();',
      tbl, tbl
    );
  END LOOP;
END;
$$;

-- 2. Expire stale pending holds (releases vehicle availability immediately)
CREATE OR REPLACE FUNCTION expire_pending_holds(p_vehicle_id uuid DEFAULT NULL)
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_released_count integer := 0;
  v_row record;
BEGIN
  FOR v_row IN
    UPDATE bookings
    SET
      hold_active = false,
      hold_released_at = now(),
      updated_at = now()
    WHERE
      hold_active = true
      AND hold_expires_at IS NOT NULL
      AND hold_expires_at <= now()
      AND status IN ('pending', 'under_review')
      AND (p_vehicle_id IS NULL OR vehicle_id = p_vehicle_id)
    RETURNING id, status
  LOOP
    v_released_count := v_released_count + 1;
    INSERT INTO booking_status_history (booking_id, from_status, to_status, actor_type, reason, metadata)
    VALUES (
      v_row.id,
      v_row.status,
      v_row.status,
      'system',
      'Pending hold expired automatically; vehicle availability released.',
      jsonb_build_object('event', 'hold_expired', 'released_at', now())
    );
  END LOOP;

  RETURN v_released_count;
END;
$$;

-- 3. Authoritative Availability Checker using [pickup, effective_return)
CREATE OR REPLACE FUNCTION check_vehicle_availability(
  p_vehicle_id uuid,
  p_pickup timestamptz,
  p_return timestamptz,
  p_turnaround_minutes integer DEFAULT 60,
  p_exclude_booking_id uuid DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
AS $$
DECLARE
  v_vehicle record;
  v_effective_end timestamptz;
  v_requested_range tstzrange;
  v_fleet_block record;
  v_vehicle_block record;
  v_maint record;
  v_booking record;
BEGIN
  IF p_return <= p_pickup THEN
    RETURN jsonb_build_object(
      'available', false,
      'conflict_type', 'invalid_range',
      'reason', 'Return date/time must be strictly after pickup date/time.'
    );
  END IF;

  SELECT id, operational_status, name_en
  INTO v_vehicle
  FROM vehicles
  WHERE id = p_vehicle_id;

  IF NOT FOUND THEN
    RETURN jsonb_build_object(
      'available', false,
      'conflict_type', 'not_found',
      'reason', 'Vehicle does not exist.'
    );
  END IF;

  IF v_vehicle.operational_status = 'archived' THEN
    RETURN jsonb_build_object(
      'available', false,
      'conflict_type', 'archived',
      'reason', 'Vehicle is archived and unavailable for booking.'
    );
  END IF;

  v_effective_end := p_return + (GREATEST(COALESCE(p_turnaround_minutes, 0), 0) * interval '1 minute');
  v_requested_range := tstzrange(p_pickup, v_effective_end, '[)');

  -- A. Fleet-wide active blocks (independent from vehicle-specific blocks)
  SELECT id, block_type, reason, start_datetime, end_datetime, is_indefinite
  INTO v_fleet_block
  FROM fleet_availability_blocks
  WHERE is_active = true
    AND tstzrange(
          start_datetime,
          CASE WHEN is_indefinite THEN 'infinity'::timestamptz ELSE end_datetime END,
          '[)'
        ) && v_requested_range
  ORDER BY is_indefinite DESC, end_datetime DESC NULLS FIRST
  LIMIT 1;

  IF FOUND THEN
    RETURN jsonb_build_object(
      'available', false,
      'conflict_type', 'fleet_block',
      'conflict_id', v_fleet_block.id,
      'conflict_until', v_fleet_block.end_datetime,
      'is_indefinite', v_fleet_block.is_indefinite,
      'reason', v_fleet_block.reason
    );
  END IF;

  -- B. Vehicle-specific active blocks (including maintenance / unavailable_until)
  SELECT id, block_type, reason, start_datetime, end_datetime, is_indefinite
  INTO v_vehicle_block
  FROM vehicle_availability_blocks
  WHERE vehicle_id = p_vehicle_id
    AND is_active = true
    AND tstzrange(
          start_datetime,
          CASE WHEN is_indefinite THEN 'infinity'::timestamptz ELSE end_datetime END,
          '[)'
        ) && v_requested_range
  ORDER BY is_indefinite DESC, end_datetime DESC NULLS FIRST
  LIMIT 1;

  IF FOUND THEN
    RETURN jsonb_build_object(
      'available', false,
      'conflict_type', v_vehicle_block.block_type,
      'conflict_id', v_vehicle_block.id,
      'conflict_until', v_vehicle_block.end_datetime,
      'is_indefinite', v_vehicle_block.is_indefinite,
      'reason', v_vehicle_block.reason
    );
  END IF;

  -- C. Incomplete maintenance records without explicit block fallback
  SELECT id, title, start_datetime, end_datetime
  INTO v_maint
  FROM maintenance_records
  WHERE vehicle_id = p_vehicle_id
    AND is_completed = false
    AND tstzrange(
          start_datetime,
          COALESCE(end_datetime, 'infinity'::timestamptz),
          '[)'
        ) && v_requested_range
  LIMIT 1;

  IF FOUND THEN
    RETURN jsonb_build_object(
      'available', false,
      'conflict_type', 'maintenance',
      'conflict_id', v_maint.id,
      'conflict_until', v_maint.end_datetime,
      'is_indefinite', v_maint.end_datetime IS NULL,
      'reason', v_maint.title
    );
  END IF;

  -- D. Committed bookings or active non-expired holds
  SELECT id, booking_code, status, pickup_datetime, effective_return_datetime, hold_expires_at
  INTO v_booking
  FROM bookings
  WHERE vehicle_id = p_vehicle_id
    AND (p_exclude_booking_id IS NULL OR id <> p_exclude_booking_id)
    AND (
      status IN ('approved', 'confirmed', 'active')
      OR (
        status IN ('pending', 'under_review')
        AND hold_active = true
        AND (hold_expires_at IS NULL OR hold_expires_at > now())
      )
    )
    AND tstzrange(pickup_datetime, effective_return_datetime, '[)') && v_requested_range
  ORDER BY effective_return_datetime DESC
  LIMIT 1;

  IF FOUND THEN
    RETURN jsonb_build_object(
      'available', false,
      'conflict_type', CASE WHEN v_booking.status IN ('pending', 'under_review') THEN 'pending_hold' ELSE 'booking' END,
      'conflict_id', v_booking.id,
      'conflict_until', v_booking.effective_return_datetime,
      'reason', CASE
        WHEN v_booking.status IN ('pending', 'under_review') THEN 'Vehicle currently has an active temporary hold for overlapping dates.'
        ELSE 'Vehicle is already booked for the selected date and time range.'
      END
    );
  END IF;

  RETURN jsonb_build_object(
    'available', true,
    'conflict_type', null,
    'conflict_until', null,
    'reason', null
  );
END;
$$;

-- 4. Concurrency-Safe Guest Booking Creation
CREATE OR REPLACE FUNCTION create_guest_booking_atomic(
  p_vehicle_id uuid,
  p_booking_code text,
  p_tracking_token_hash text,
  p_pickup_datetime timestamptz,
  p_return_datetime timestamptz,
  p_turnaround_minutes integer,
  p_pickup_location text,
  p_dropoff_location text,
  p_delivery_preference text,
  p_drive_mode text,
  p_customer_name text,
  p_customer_phone text,
  p_customer_phone_normalized text,
  p_customer_email text,
  p_driving_license_details text,
  p_customer_notes text,
  p_coupon_code text,
  p_hold_active boolean,
  p_hold_expires_at timestamptz,
  p_estimated_total_bdt numeric,
  p_security_deposit_bdt numeric,
  p_snapshot jsonb
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_avail jsonb;
  v_customer_id uuid;
  v_booking_id uuid;
  v_effective_end timestamptz;
BEGIN
  -- Vehicle-level pessimistic row lock prevents race conditions on simultaneous submits
  PERFORM id FROM vehicles WHERE id = p_vehicle_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'SHRABON_NOT_FOUND:Vehicle not found.';
  END IF;

  -- Release expired holds on this vehicle first
  PERFORM expire_pending_holds(p_vehicle_id);

  -- Revalidate availability under lock
  v_avail := check_vehicle_availability(p_vehicle_id, p_pickup_datetime, p_return_datetime, p_turnaround_minutes, NULL);
  IF NOT COALESCE((v_avail->>'available')::boolean, false) THEN
    RAISE EXCEPTION 'SHRABON_UNAVAILABLE:%', COALESCE(v_avail->>'reason', 'Vehicle is unavailable for the selected dates.');
  END IF;

  -- Upsert guest customer by normalized phone (no login credentials created)
  INSERT INTO customers (full_name, phone, phone_normalized, email, driving_license_number)
  VALUES (p_customer_name, p_customer_phone, p_customer_phone_normalized, NULLIF(p_customer_email, ''), NULLIF(p_driving_license_details, ''))
  ON CONFLICT (phone_normalized) DO UPDATE
    SET full_name = EXCLUDED.full_name,
        phone = EXCLUDED.phone,
        email = COALESCE(EXCLUDED.email, customers.email),
        driving_license_number = COALESCE(EXCLUDED.driving_license_number, customers.driving_license_number),
        updated_at = now()
  RETURNING id INTO v_customer_id;

  v_effective_end := p_return_datetime + (GREATEST(COALESCE(p_turnaround_minutes, 0), 0) * interval '1 minute');

  INSERT INTO bookings (
    booking_code, tracking_token_hash, vehicle_id, customer_id, status,
    pickup_datetime, return_datetime, effective_return_datetime,
    pickup_location, dropoff_location, delivery_preference, drive_mode,
    customer_name, customer_phone, customer_email, driving_license_details,
    customer_notes, coupon_code, hold_active, hold_expires_at,
    estimated_total_bdt, final_total_bdt, security_deposit_bdt
  ) VALUES (
    p_booking_code, p_tracking_token_hash, p_vehicle_id, v_customer_id, 'pending',
    p_pickup_datetime, p_return_datetime, v_effective_end,
    p_pickup_location, NULLIF(p_dropoff_location, ''), p_delivery_preference, p_drive_mode,
    p_customer_name, p_customer_phone, NULLIF(p_customer_email, ''), NULLIF(p_driving_license_details, ''),
    NULLIF(p_customer_notes, ''), NULLIF(p_coupon_code, ''), p_hold_active, p_hold_expires_at,
    p_estimated_total_bdt, p_estimated_total_bdt, p_security_deposit_bdt
  )
  RETURNING id INTO v_booking_id;

  INSERT INTO booking_price_snapshots (
    booking_id, pricing_tier, duration_hours, duration_days, extra_days, extra_hours,
    base_rate_bdt, base_subtotal_bdt, seasonal_adjustment_bdt, delivery_charge_bdt,
    chauffeur_fee_bdt, discount_bdt, coupon_code, rental_total_bdt, security_deposit_bdt,
    breakdown, is_locked
  ) VALUES (
    v_booking_id,
    COALESCE(p_snapshot->>'pricing_tier', 'daily'),
    COALESCE((p_snapshot->>'duration_hours')::numeric, 24),
    COALESCE((p_snapshot->>'duration_days')::integer, 1),
    COALESCE((p_snapshot->>'extra_days')::integer, 0),
    COALESCE((p_snapshot->>'extra_hours')::integer, 0),
    COALESCE((p_snapshot->>'base_rate_bdt')::numeric, p_estimated_total_bdt),
    COALESCE((p_snapshot->>'base_subtotal_bdt')::numeric, p_estimated_total_bdt),
    COALESCE((p_snapshot->>'seasonal_adjustment_bdt')::numeric, 0),
    COALESCE((p_snapshot->>'delivery_charge_bdt')::numeric, 0),
    COALESCE((p_snapshot->>'chauffeur_fee_bdt')::numeric, 0),
    COALESCE((p_snapshot->>'discount_bdt')::numeric, 0),
    NULLIF(p_coupon_code, ''),
    p_estimated_total_bdt,
    p_security_deposit_bdt,
    COALESCE(p_snapshot, '{}'::jsonb),
    false
  );

  INSERT INTO booking_status_history (booking_id, from_status, to_status, actor_type, reason)
  VALUES (v_booking_id, NULL, 'pending', 'customer', 'Guest booking request submitted.');

  INSERT INTO audit_logs (actor_type, action, entity_type, entity_id, after_state)
  VALUES (
    'guest',
    'booking.created',
    'bookings',
    v_booking_id::text,
    jsonb_build_object(
      'booking_code', p_booking_code,
      'vehicle_id', p_vehicle_id,
      'pickup_datetime', p_pickup_datetime,
      'return_datetime', p_return_datetime,
      'estimated_total_bdt', p_estimated_total_bdt
    )
  );

  RETURN jsonb_build_object(
    'booking_id', v_booking_id,
    'booking_code', p_booking_code,
    'customer_id', v_customer_id,
    'status', 'pending'
  );
EXCEPTION
  WHEN exclusion_violation THEN
    RAISE EXCEPTION 'SHRABON_UNAVAILABLE:Vehicle was just reserved by another concurrent request.';
END;
$$;
