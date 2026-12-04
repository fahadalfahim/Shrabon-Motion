-- ==============================================================================
-- Shrabon Motion — 004 Admin Transactional RPCs (Status, Blocks, Payments)
-- ==============================================================================

-- 1. Transactional Booking Status Transition with Revalidation
CREATE OR REPLACE FUNCTION transition_booking_status_atomic(
  p_booking_id uuid,
  p_to_status text,
  p_actor_id uuid,
  p_reason text DEFAULT NULL,
  p_turnaround_minutes integer DEFAULT 60,
  p_late_fee_bdt numeric DEFAULT 0,
  p_actual_return_datetime timestamptz DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_booking record;
  v_avail jsonb;
BEGIN
  SELECT * INTO v_booking
  FROM bookings
  WHERE id = p_booking_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'SHRABON_NOT_FOUND:Booking not found.';
  END IF;

  -- Lock vehicle row to serialize against concurrent bookings/approvals
  PERFORM id FROM vehicles WHERE id = v_booking.vehicle_id FOR UPDATE;
  PERFORM expire_pending_holds(v_booking.vehicle_id);

  -- Revalidate availability before approving, confirming, or starting rental
  IF p_to_status IN ('approved', 'confirmed', 'active') THEN
    v_avail := check_vehicle_availability(
      v_booking.vehicle_id,
      v_booking.pickup_datetime,
      v_booking.return_datetime,
      p_turnaround_minutes,
      v_booking.id
    );
    IF NOT COALESCE((v_avail->>'available')::boolean, false) THEN
      RAISE EXCEPTION 'SHRABON_UNAVAILABLE:%', COALESCE(v_avail->>'reason', 'Conflicting booking or availability block exists.');
    END IF;
  END IF;

  UPDATE bookings
  SET
    status = p_to_status,
    hold_active = CASE
      WHEN p_to_status IN ('rejected', 'cancelled', 'completed') THEN false
      WHEN p_to_status IN ('approved', 'confirmed', 'active') THEN false
      ELSE hold_active
    END,
    hold_released_at = CASE
      WHEN p_to_status IN ('rejected', 'cancelled', 'completed', 'approved', 'confirmed', 'active') AND hold_active = true
      THEN now()
      ELSE hold_released_at
    END,
    confirmed_at = CASE WHEN p_to_status = 'confirmed' AND confirmed_at IS NULL THEN now() ELSE confirmed_at END,
    started_at = CASE WHEN p_to_status = 'active' AND started_at IS NULL THEN now() ELSE started_at END,
    completed_at = CASE WHEN p_to_status = 'completed' AND completed_at IS NULL THEN now() ELSE completed_at END,
    cancelled_at = CASE WHEN p_to_status = 'cancelled' AND cancelled_at IS NULL THEN now() ELSE cancelled_at END,
    cancellation_reason = CASE WHEN p_to_status = 'cancelled' THEN COALESCE(p_reason, cancellation_reason) ELSE cancellation_reason END,
    rejection_reason = CASE WHEN p_to_status = 'rejected' THEN COALESCE(p_reason, rejection_reason) ELSE rejection_reason END,
    actual_return_datetime = COALESCE(p_actual_return_datetime, actual_return_datetime),
    late_fee_bdt = CASE WHEN p_late_fee_bdt > 0 THEN p_late_fee_bdt ELSE late_fee_bdt END,
    final_total_bdt = CASE WHEN p_late_fee_bdt > 0 THEN estimated_total_bdt + p_late_fee_bdt ELSE final_total_bdt END,
    updated_at = now()
  WHERE id = p_booking_id;

  -- Lock immutable price snapshot upon confirmation
  IF p_to_status = 'confirmed' THEN
    UPDATE booking_price_snapshots
    SET is_locked = true, locked_at = now()
    WHERE booking_id = p_booking_id;
  END IF;

  INSERT INTO booking_status_history (booking_id, from_status, to_status, changed_by, actor_type, reason)
  VALUES (p_booking_id, v_booking.status, p_to_status, p_actor_id, 'admin', p_reason);

  INSERT INTO audit_logs (actor_id, actor_type, action, entity_type, entity_id, before_state, after_state)
  VALUES (
    p_actor_id,
    'admin',
    'booking.status_changed',
    'bookings',
    p_booking_id::text,
    jsonb_build_object('status', v_booking.status),
    jsonb_build_object('status', p_to_status, 'reason', p_reason)
  );

  RETURN jsonb_build_object(
    'booking_id', p_booking_id,
    'from_status', v_booking.status,
    'to_status', p_to_status
  );
EXCEPTION
  WHEN exclusion_violation THEN
    RAISE EXCEPTION 'SHRABON_UNAVAILABLE:Another confirmed booking overlaps this vehicle interval.';
END;
$$;

-- 2. Create Individual Vehicle Availability Block (never silently overwrites confirmed bookings)
CREATE OR REPLACE FUNCTION create_vehicle_block_atomic(
  p_vehicle_id uuid,
  p_start_datetime timestamptz,
  p_end_datetime timestamptz,
  p_is_indefinite boolean,
  p_block_type text,
  p_reason text,
  p_created_by uuid
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_conflict record;
  v_block_id uuid;
  v_range tstzrange;
BEGIN
  PERFORM id FROM vehicles WHERE id = p_vehicle_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'SHRABON_NOT_FOUND:Vehicle not found.';
  END IF;

  v_range := tstzrange(
    p_start_datetime,
    CASE WHEN p_is_indefinite THEN 'infinity'::timestamptz ELSE p_end_datetime END,
    '[)'
  );

  SELECT id, booking_code, status, pickup_datetime, return_datetime
  INTO v_conflict
  FROM bookings
  WHERE vehicle_id = p_vehicle_id
    AND status IN ('approved', 'confirmed', 'active')
    AND tstzrange(pickup_datetime, effective_return_datetime, '[)') && v_range
  LIMIT 1;

  IF FOUND THEN
    RAISE EXCEPTION 'SHRABON_BOOKING_CONFLICT:Cannot block vehicle during confirmed booking % (% to %). Cancel or reschedule that booking first.',
      v_conflict.booking_code, v_conflict.pickup_datetime, v_conflict.return_datetime;
  END IF;

  INSERT INTO vehicle_availability_blocks (
    vehicle_id, start_datetime, end_datetime, is_indefinite, block_type, reason, is_active, created_by
  ) VALUES (
    p_vehicle_id, p_start_datetime, CASE WHEN p_is_indefinite THEN NULL ELSE p_end_datetime END,
    p_is_indefinite, p_block_type, p_reason, true, p_created_by
  )
  RETURNING id INTO v_block_id;

  INSERT INTO audit_logs (actor_id, actor_type, action, entity_type, entity_id, after_state)
  VALUES (
    p_created_by, 'admin', 'availability.vehicle_blocked', 'vehicle_availability_blocks', v_block_id::text,
    jsonb_build_object('vehicle_id', p_vehicle_id, 'start', p_start_datetime, 'end', p_end_datetime, 'indefinite', p_is_indefinite, 'reason', p_reason)
  );

  RETURN jsonb_build_object('block_id', v_block_id, 'vehicle_id', p_vehicle_id);
END;
$$;

-- 3. Create Global Fleet Availability Block (independent from individual blocks, checks confirmed bookings)
CREATE OR REPLACE FUNCTION create_fleet_block_atomic(
  p_start_datetime timestamptz,
  p_end_datetime timestamptz,
  p_is_indefinite boolean,
  p_block_type text,
  p_reason text,
  p_created_by uuid
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_conflict record;
  v_block_id uuid;
  v_range tstzrange;
BEGIN
  v_range := tstzrange(
    p_start_datetime,
    CASE WHEN p_is_indefinite THEN 'infinity'::timestamptz ELSE p_end_datetime END,
    '[)'
  );

  SELECT id, booking_code, vehicle_id, pickup_datetime, return_datetime
  INTO v_conflict
  FROM bookings
  WHERE status IN ('approved', 'confirmed', 'active')
    AND tstzrange(pickup_datetime, effective_return_datetime, '[)') && v_range
  LIMIT 1;

  IF FOUND THEN
    RAISE EXCEPTION 'SHRABON_BOOKING_CONFLICT:Fleet block conflicts with confirmed booking % (% to %). Resolve active/confirmed bookings first.',
      v_conflict.booking_code, v_conflict.pickup_datetime, v_conflict.return_datetime;
  END IF;

  INSERT INTO fleet_availability_blocks (
    start_datetime, end_datetime, is_indefinite, block_type, reason, is_active, created_by
  ) VALUES (
    p_start_datetime, CASE WHEN p_is_indefinite THEN NULL ELSE p_end_datetime END,
    p_is_indefinite, p_block_type, p_reason, true, p_created_by
  )
  RETURNING id INTO v_block_id;

  INSERT INTO audit_logs (actor_id, actor_type, action, entity_type, entity_id, after_state)
  VALUES (
    p_created_by, 'admin', 'availability.fleet_blocked', 'fleet_availability_blocks', v_block_id::text,
    jsonb_build_object('start', p_start_datetime, 'end', p_end_datetime, 'indefinite', p_is_indefinite, 'reason', p_reason)
  );

  RETURN jsonb_build_object('block_id', v_block_id);
END;
$$;

-- 4. Atomic Payment Recording (separates security deposits from rental revenue)
CREATE OR REPLACE FUNCTION record_payment_atomic(
  p_booking_id uuid,
  p_payment_category text,
  p_method text,
  p_amount_bdt numeric,
  p_receipt_number text,
  p_reference_number text,
  p_notes text,
  p_recorded_by uuid,
  p_idempotency_key text DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_booking record;
  v_payment_id uuid;
  v_existing uuid;
BEGIN
  IF p_idempotency_key IS NOT NULL THEN
    SELECT payment_id INTO v_existing
    FROM payment_transactions
    WHERE idempotency_key = p_idempotency_key;
    IF FOUND THEN
      RETURN jsonb_build_object('payment_id', v_existing, 'deduplicated', true);
    END IF;
  END IF;

  SELECT * INTO v_booking FROM bookings WHERE id = p_booking_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'SHRABON_NOT_FOUND:Booking not found.';
  END IF;

  INSERT INTO payments (
    booking_id, customer_id, payment_category, method, amount_bdt, status,
    receipt_number, reference_number, notes, recorded_by
  ) VALUES (
    p_booking_id, v_booking.customer_id, p_payment_category, p_method, p_amount_bdt, 'completed',
    p_receipt_number, NULLIF(p_reference_number, ''), NULLIF(p_notes, ''), p_recorded_by
  )
  RETURNING id INTO v_payment_id;

  INSERT INTO payment_transactions (
    payment_id, booking_id, provider, external_tx_id, idempotency_key,
    amount_bdt, currency, status, webhook_verified
  ) VALUES (
    v_payment_id, p_booking_id, p_method, NULLIF(p_reference_number, ''), p_idempotency_key,
    p_amount_bdt, 'BDT', 'completed', true
  );

  IF p_payment_category = 'security_deposit' THEN
    UPDATE bookings SET paid_deposit_bdt = paid_deposit_bdt + p_amount_bdt WHERE id = p_booking_id;
  ELSE
    UPDATE bookings SET paid_rental_bdt = paid_rental_bdt + p_amount_bdt WHERE id = p_booking_id;
  END IF;

  INSERT INTO audit_logs (actor_id, actor_type, action, entity_type, entity_id, after_state)
  VALUES (
    p_recorded_by, 'admin', 'payment.recorded', 'payments', v_payment_id::text,
    jsonb_build_object('booking_id', p_booking_id, 'category', p_payment_category, 'method', p_method, 'amount_bdt', p_amount_bdt)
  );

  RETURN jsonb_build_object('payment_id', v_payment_id, 'deduplicated', false);
END;
$$;
