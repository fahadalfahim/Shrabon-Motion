import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { requireAdminSession } from '@/lib/auth/admin-session';
import { apiError } from '@/lib/http/api';
import { entityIdSchema } from '@/lib/validation/ids';
import { listVehicles, upsertVehicle } from '@/modules/cars/service';

const vehicleUpsertSchema = z.object({
  id: entityIdSchema.optional(),
  slug: z.string().min(2).max(120),
  name_en: z.string().min(2).max(160),
  name_bn: z.string().min(2).max(160),
  brand: z.string().min(1).max(80),
  model: z.string().min(1).max(120),
  year: z.coerce.number().int().min(1995).max(2100),
  category: z.enum(['sedan', 'suv', 'mpv', 'luxury', 'compact', 'microbus']),
  registration_number: z.string().min(3).max(40),
  color_en: z.string().optional(),
  color_bn: z.string().optional(),
  transmission: z.enum(['automatic', 'manual', 'cvt']),
  fuel_type: z.enum(['hybrid', 'petrol', 'octane', 'diesel', 'cng', 'ev']),
  seats: z.coerce.number().int().min(1).max(30),
  luggage_capacity: z.coerce.number().int().min(0).max(20),
  mileage_limit_km_per_day: z.coerce.number().int().nullable().optional(),
  base_daily_rate_bdt: z.coerce.number().min(0),
  weekly_rate_bdt: z.coerce.number().min(0).nullable().optional(),
  monthly_rate_bdt: z.coerce.number().min(0).nullable().optional(),
  extra_day_rate_bdt: z.coerce.number().min(0).nullable().optional(),
  extra_hour_rate_bdt: z.coerce.number().min(0).nullable().optional(),
  security_deposit_bdt: z.coerce.number().min(0),
  delivery_charge_bdt: z.coerce.number().min(0),
  late_fee_per_hour_bdt: z.coerce.number().min(0),
  chauffeur_available: z.boolean().default(true),
  self_drive_available: z.boolean().default(false),
  operational_status: z.enum(['available', 'maintenance', 'archived']).default('available'),
  is_featured: z.boolean().default(false),
  featured_order: z.coerce.number().int().default(0),
  description_en: z.string().optional(),
  description_bn: z.string().optional(),
  terms_en: z.string().optional(),
  terms_bn: z.string().optional(),
  features_en: z.array(z.string()).optional(),
  features_bn: z.array(z.string()).optional(),
  specs: z.record(z.string(), z.string()).optional(),
  insurance_expiry: z.string().nullable().optional(),
  registration_expiry: z.string().nullable().optional(),
  fitness_expiry: z.string().nullable().optional(),
  image_urls: z.array(z.string()).optional(),
});

export async function GET(req: NextRequest) {
  try {
    const sp = req.nextUrl.searchParams;
    const includeArchived = sp.get('includeArchived') === 'true';
    if (includeArchived) {
      await requireAdminSession('vehicles.read');
    }

    const pickupRaw = sp.get('pickup');
    const returnRaw = sp.get('return');
    const pickupDatetime = pickupRaw ? new Date(pickupRaw) : undefined;
    const returnDatetime = returnRaw ? new Date(returnRaw) : undefined;
    const maxPrice = sp.get('maxPrice') ? Number(sp.get('maxPrice')) : undefined;

    const vehicles = await listVehicles({
      includeArchived,
      category: sp.get('category') || undefined,
      search: sp.get('search') || undefined,
      maxDailyRate: maxPrice,
      pickupDatetime: pickupDatetime && !Number.isNaN(pickupDatetime.getTime()) ? pickupDatetime : undefined,
      returnDatetime: returnDatetime && !Number.isNaN(returnDatetime.getTime()) ? returnDatetime : undefined,
      onlyAvailableForRange: sp.get('onlyAvailable') === 'true',
    });

    return NextResponse.json({ vehicles });
  } catch (err) {
    return apiError(err, 500);
  }
}

export async function POST(req: NextRequest) {
  try {
    const session = await requireAdminSession('vehicles.write');
    const body = await req.json();
    const parsed = vehicleUpsertSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.issues[0]?.message || 'Invalid vehicle payload' }, { status: 400 });
    }
    const result = await upsertVehicle(parsed.data, session.id);
    return NextResponse.json(result, { status: parsed.data.id ? 200 : 201 });
  } catch (err) {
    return apiError(err);
  }
}
