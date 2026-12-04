import { defaultDb, type DbQueryable } from '@/lib/db/postgres';
import type { PriceBreakdown } from '@/types';

export interface PricingRuleRow {
  id: string;
  vehicle_id: string | null;
  name_en: string;
  rule_type: 'seasonal' | 'weekend' | 'duration_discount' | 'surcharge';
  multiplier: string | number;
  flat_adjustment_bdt: string | number;
  min_days: number | null;
  max_days: number | null;
  start_date: string | null;
  end_date: string | null;
}

export interface CouponRow {
  id: string;
  code: string;
  discount_type: 'percentage' | 'fixed';
  discount_value: string | number;
  min_order_bdt: string | number;
  max_discount_bdt: string | number | null;
  usage_limit: number | null;
  used_count: number;
  valid_from: string | null;
  valid_until: string | null;
  is_active: boolean;
}

export interface ComputePriceInput {
  vehicle: {
    id: string;
    base_daily_rate_bdt: number | string;
    weekly_rate_bdt?: number | string | null;
    monthly_rate_bdt?: number | string | null;
    extra_day_rate_bdt?: number | string | null;
    extra_hour_rate_bdt?: number | string | null;
    security_deposit_bdt: number | string;
    delivery_charge_bdt: number | string;
  };
  pickupDatetime: Date;
  returnDatetime: Date;
  deliveryPreference: 'pickup_hub' | 'dhaka_delivery' | 'airport_pickup' | 'chauffeur_included';
  driveMode: 'with_driver' | 'self_drive';
  rules?: PricingRuleRow[];
  coupon?: CouponRow | null;
}

export function calculateRentalPrice(input: ComputePriceInput): PriceBreakdown {
  const ms = input.returnDatetime.getTime() - input.pickupDatetime.getTime();
  if (!Number.isFinite(ms) || ms <= 0) {
    throw new Error('Return datetime must be after pickup datetime.');
  }

  const totalHours = Math.round((ms / (1000 * 60 * 60)) * 100) / 100;
  const fullDays = Math.floor(totalHours / 24);
  const remHours = Math.ceil(totalHours - fullDays * 24);

  const dailyRate = Number(input.vehicle.base_daily_rate_bdt);
  const weeklyRate = input.vehicle.weekly_rate_bdt ? Number(input.vehicle.weekly_rate_bdt) : null;
  const monthlyRate = input.vehicle.monthly_rate_bdt ? Number(input.vehicle.monthly_rate_bdt) : null;
  const extraDayRate = input.vehicle.extra_day_rate_bdt
    ? Number(input.vehicle.extra_day_rate_bdt)
    : dailyRate;
  const extraHourRate = input.vehicle.extra_hour_rate_bdt
    ? Number(input.vehicle.extra_hour_rate_bdt)
    : Math.round(dailyRate * 0.15);

  let pricingTier: PriceBreakdown['pricing_tier'] = 'daily';
  let billableDays = Math.max(1, fullDays);
  let extraDays = 0;
  let extraHours = 0;
  let baseRateUsed = dailyRate;
  let baseSubtotal = 0;

  // Treat > 3 hours past full days as either extra hours (up to 4h) or an extra rental day
  if (fullDays === 0) {
    billableDays = 1;
    baseSubtotal = dailyRate;
  } else if (monthlyRate && fullDays >= 30) {
    pricingTier = 'monthly';
    const months = Math.floor(fullDays / 30);
    extraDays = fullDays % 30;
    if (remHours > 4) {
      extraDays += 1;
    } else if (remHours > 0) {
      extraHours = remHours;
    }
    baseRateUsed = monthlyRate;
    baseSubtotal = months * monthlyRate + extraDays * extraDayRate + extraHours * extraHourRate;
  } else if (weeklyRate && fullDays >= 7) {
    pricingTier = 'weekly';
    const weeks = Math.floor(fullDays / 7);
    extraDays = fullDays % 7;
    if (remHours > 4) {
      extraDays += 1;
    } else if (remHours > 0) {
      extraHours = remHours;
    }
    baseRateUsed = weeklyRate;
    baseSubtotal = weeks * weeklyRate + extraDays * extraDayRate + extraHours * extraHourRate;
  } else {
    pricingTier = remHours > 0 && remHours <= 4 ? 'custom' : 'daily';
    if (remHours > 4) {
      billableDays = fullDays + 1;
      baseSubtotal = billableDays * dailyRate;
    } else if (remHours > 0) {
      extraHours = remHours;
      baseSubtotal = fullDays * dailyRate + extraHours * extraHourRate;
    } else {
      baseSubtotal = fullDays * dailyRate;
    }
  }

  let runningTotal = baseSubtotal;
  let seasonalAdjustment = 0;
  const appliedRules: string[] = [];

  for (const rule of input.rules || []) {
    const matchesDays =
      (rule.min_days == null || billableDays >= rule.min_days) &&
      (rule.max_days == null || billableDays <= rule.max_days);
    const matchesWindow =
      (!rule.start_date || input.returnDatetime >= new Date(rule.start_date)) &&
      (!rule.end_date || input.pickupDatetime <= new Date(rule.end_date));

    if (!matchesDays || !matchesWindow) continue;

    const mult = Number(rule.multiplier || 1);
    const flat = Number(rule.flat_adjustment_bdt || 0);
    const delta = runningTotal * (mult - 1) + flat;
    seasonalAdjustment += delta;
    runningTotal += delta;
    appliedRules.push(rule.name_en);
  }

  const deliveryCharge =
    input.deliveryPreference === 'dhaka_delivery' || input.deliveryPreference === 'airport_pickup'
      ? Number(input.vehicle.delivery_charge_bdt || 0)
      : 0;

  const chauffeurFee = 0; // Included in standard Bangladesh chauffeur packages; configurable per vehicle terms
  const preDiscountTotal = Math.max(0, Math.round(baseSubtotal + seasonalAdjustment + deliveryCharge + chauffeurFee));

  let discountBdt = 0;
  let validatedCouponCode: string | null = null;

  if (input.coupon && input.coupon.is_active) {
    const now = new Date();
    const validFromOk = !input.coupon.valid_from || now >= new Date(input.coupon.valid_from);
    const validUntilOk = !input.coupon.valid_until || now <= new Date(input.coupon.valid_until);
    const usageOk = input.coupon.usage_limit == null || input.coupon.used_count < input.coupon.usage_limit;
    const minOrderOk = preDiscountTotal >= Number(input.coupon.min_order_bdt || 0);

    if (validFromOk && validUntilOk && usageOk && minOrderOk) {
      validatedCouponCode = input.coupon.code;
      if (input.coupon.discount_type === 'percentage') {
        discountBdt = (preDiscountTotal * Number(input.coupon.discount_value)) / 100;
        if (input.coupon.max_discount_bdt != null) {
          discountBdt = Math.min(discountBdt, Number(input.coupon.max_discount_bdt));
        }
      } else {
        discountBdt = Number(input.coupon.discount_value);
      }
      discountBdt = Math.min(preDiscountTotal, Math.round(discountBdt));
    }
  }

  const rentalTotal = Math.max(0, Math.round(preDiscountTotal - discountBdt));
  const securityDeposit = Math.max(0, Math.round(Number(input.vehicle.security_deposit_bdt || 0)));

  return {
    pricing_tier: pricingTier,
    duration_hours: totalHours,
    duration_days: billableDays,
    extra_days: extraDays,
    extra_hours: extraHours,
    base_rate_bdt: Math.round(baseRateUsed),
    base_subtotal_bdt: Math.round(baseSubtotal),
    seasonal_adjustment_bdt: Math.round(seasonalAdjustment),
    delivery_charge_bdt: Math.round(deliveryCharge),
    chauffeur_fee_bdt: chauffeurFee,
    discount_bdt: Math.round(discountBdt),
    coupon_code: validatedCouponCode,
    rental_total_bdt: rentalTotal,
    security_deposit_bdt: securityDeposit,
    grand_total_with_deposit_bdt: rentalTotal + securityDeposit,
    applied_rules: appliedRules,
  };
}

export async function calculateServerSidePrice(
  params: {
    vehicleId: string;
    pickupDatetime: Date;
    returnDatetime: Date;
    deliveryPreference: 'pickup_hub' | 'dhaka_delivery' | 'airport_pickup' | 'chauffeur_included';
    driveMode: 'with_driver' | 'self_drive';
    couponCode?: string | null;
  },
  db: DbQueryable = defaultDb
): Promise<PriceBreakdown> {
  const vehicleRes = await db.query<ComputePriceInput['vehicle']>(
    `SELECT id, base_daily_rate_bdt, weekly_rate_bdt, monthly_rate_bdt,
            extra_day_rate_bdt, extra_hour_rate_bdt, security_deposit_bdt, delivery_charge_bdt
     FROM vehicles WHERE id = $1 AND operational_status <> 'archived' LIMIT 1`,
    [params.vehicleId]
  );
  const vehicle = vehicleRes.rows[0];
  if (!vehicle) {
    throw new Error('Vehicle not found.');
  }

  const rulesRes = await db.query<PricingRuleRow>(
    `SELECT id, vehicle_id, name_en, rule_type, multiplier, flat_adjustment_bdt, min_days, max_days, start_date, end_date
     FROM pricing_rules
     WHERE is_active = true AND (vehicle_id IS NULL OR vehicle_id = $1)
     ORDER BY priority ASC`,
    [params.vehicleId]
  );

  let coupon: CouponRow | null = null;
  if (params.couponCode && params.couponCode.trim()) {
    const cRes = await db.query<CouponRow>(
      `SELECT id, code, discount_type, discount_value, min_order_bdt, max_discount_bdt,
              usage_limit, used_count, valid_from, valid_until, is_active
       FROM coupons
       WHERE upper(code) = upper($1) AND is_active = true
       LIMIT 1`,
      [params.couponCode.trim()]
    );
    coupon = cRes.rows[0] ?? null;
  }

  return calculateRentalPrice({
    vehicle,
    pickupDatetime: params.pickupDatetime,
    returnDatetime: params.returnDatetime,
    deliveryPreference: params.deliveryPreference,
    driveMode: params.driveMode,
    rules: rulesRes.rows,
    coupon,
  });
}
