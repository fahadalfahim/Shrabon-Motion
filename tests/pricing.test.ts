import { describe, expect, it } from 'vitest';
import { calculateRentalPrice } from '@/modules/pricing/calculator';
import {
  hashPassword,
  normalizeBangladeshPhone,
  signSessionToken,
  verifyPassword,
  verifySessionToken,
} from '@/lib/security/tokens';

describe('Server-Side Pricing & Security Utilities', () => {
  const sampleVehicle = {
    id: 'veh-1',
    base_daily_rate_bdt: 5000,
    weekly_rate_bdt: 30000,
    monthly_rate_bdt: 110000,
    extra_day_rate_bdt: 4500,
    extra_hour_rate_bdt: 600,
    security_deposit_bdt: 15000,
    delivery_charge_bdt: 1000,
  };

  it('computes daily rate, delivery charge, coupon cap, and separates security deposit', () => {
    const pickup = new Date('2026-12-10T09:00:00Z');
    const ret = new Date('2026-12-13T09:00:00Z'); // 3 full days

    const breakdown = calculateRentalPrice({
      vehicle: sampleVehicle,
      pickupDatetime: pickup,
      returnDatetime: ret,
      deliveryPreference: 'airport_pickup',
      driveMode: 'with_driver',
      coupon: {
        id: 'c1',
        code: 'SHRABON10',
        discount_type: 'percentage',
        discount_value: 10,
        min_order_bdt: 5000,
        max_discount_bdt: 1200,
        usage_limit: 100,
        used_count: 2,
        valid_from: null,
        valid_until: null,
        is_active: true,
      },
    });

    expect(breakdown.pricing_tier).toBe('daily');
    expect(breakdown.duration_days).toBe(3);
    expect(breakdown.base_subtotal_bdt).toBe(15000);
    expect(breakdown.delivery_charge_bdt).toBe(1000);
    expect(breakdown.discount_bdt).toBe(1200); // capped at 1200 instead of 1600
    expect(breakdown.rental_total_bdt).toBe(14800);
    expect(breakdown.security_deposit_bdt).toBe(15000);
    expect(breakdown.grand_total_with_deposit_bdt).toBe(29800);
  });

  it('applies weekly and monthly tier pricing with extra days and hours', () => {
    const pickup = new Date('2026-12-01T08:00:00Z');
    const ret = new Date('2026-12-10T10:00:00Z'); // 9 days 2 hours -> 1 week + 2 extra days + 2 extra hours

    const breakdown = calculateRentalPrice({
      vehicle: sampleVehicle,
      pickupDatetime: pickup,
      returnDatetime: ret,
      deliveryPreference: 'pickup_hub',
      driveMode: 'with_driver',
    });

    expect(breakdown.pricing_tier).toBe('weekly');
    expect(breakdown.extra_days).toBe(2);
    expect(breakdown.extra_hours).toBe(2);
    expect(breakdown.rental_total_bdt).toBe(30000 + 2 * 4500 + 2 * 600);
  });

  it('normalizes Bangladeshi mobile numbers and verifies scrypt & HMAC tokens', () => {
    expect(normalizeBangladeshPhone('01711-223344')).toBe('+8801711223344');
    expect(normalizeBangladeshPhone('8801812345678')).toBe('+8801812345678');

    const hash = hashPassword('MySecureAdmin#2026');
    expect(verifyPassword('MySecureAdmin#2026', hash)).toBe(true);
    expect(verifyPassword('WrongPassword', hash)).toBe(false);

    const token = signSessionToken({ sub: 'u-1', email: 'a@b.com', role: 'super_admin' }, 120);
    const verified = verifySessionToken(token);
    expect(verified?.sub).toBe('u-1');
    expect(verifySessionToken(`${token}tampered`)).toBeNull();
  });
});
