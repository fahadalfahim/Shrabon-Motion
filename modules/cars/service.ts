import { dbQuery, dbTransaction } from '@/lib/db/postgres';
import {
  checkVehicleAvailability,
  computeCurrentEffectiveStatus,
} from '@/modules/availability/service';
import type { Vehicle, VehicleImage } from '@/types';

export async function listVehicles(params?: {
  includeArchived?: boolean;
  category?: string;
  search?: string;
  maxDailyRate?: number;
  pickupDatetime?: Date;
  returnDatetime?: Date;
  onlyAvailableForRange?: boolean;
}): Promise<Vehicle[]> {
  const conditions: string[] = [];
  const values: unknown[] = [];

  if (!params?.includeArchived) {
    conditions.push(`operational_status <> 'archived'`);
  }
  if (params?.category && params.category !== 'all') {
    values.push(params.category);
    conditions.push(`category = $${values.length}`);
  }
  if (params?.maxDailyRate && Number.isFinite(params.maxDailyRate)) {
    values.push(params.maxDailyRate);
    conditions.push(`base_daily_rate_bdt <= $${values.length}`);
  }
  if (params?.search && params.search.trim()) {
    values.push(`%${params.search.trim()}%`);
    const idx = values.length;
    conditions.push(
      `(name_en ILIKE $${idx} OR name_bn ILIKE $${idx} OR brand ILIKE $${idx} OR model ILIKE $${idx} OR category ILIKE $${idx})`
    );
  }

  const whereSql = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
  const vRes = await dbQuery<Vehicle>(
    `SELECT * FROM vehicles ${whereSql} ORDER BY featured_order ASC, created_at ASC`,
    values
  );

  if (vRes.rows.length === 0) return [];

  const vehicleIds = vRes.rows.map((v) => v.id);
  const imgRes = await dbQuery<VehicleImage>(
    `SELECT * FROM vehicle_images WHERE vehicle_id = ANY($1::uuid[]) ORDER BY is_primary DESC, sort_order ASC`,
    [vehicleIds]
  );

  const imagesByVehicle = new Map<string, VehicleImage[]>();
  for (const img of imgRes.rows) {
    const list = imagesByVehicle.get(img.vehicle_id) || [];
    list.push(img);
    imagesByVehicle.set(img.vehicle_id, list);
  }

  const enriched: Vehicle[] = [];
  for (const row of vRes.rows) {
    const statusInfo = await computeCurrentEffectiveStatus(row.id, row.operational_status);
    let rangeAvailable = true;

    if (params?.pickupDatetime && params?.returnDatetime) {
      const check = await checkVehicleAvailability({
        vehicleId: row.id,
        pickupDatetime: params.pickupDatetime,
        returnDatetime: params.returnDatetime,
      });
      rangeAvailable = check.available;
      if (params.onlyAvailableForRange && !rangeAvailable) {
        continue;
      }
      if (!rangeAvailable) {
        statusInfo.effective_status =
          check.conflict_type === 'maintenance'
            ? 'maintenance'
            : check.conflict_type === 'pending_hold'
              ? 'pending_hold'
              : check.conflict_type === 'booking'
                ? 'rented'
                : 'temporarily_unavailable';
        statusInfo.unavailable_until = check.conflict_until ?? null;
        statusInfo.unavailable_reason = check.reason ?? null;
      } else {
        statusInfo.effective_status = 'available';
      }
    }

    enriched.push({
      ...row,
      base_daily_rate_bdt: Number(row.base_daily_rate_bdt),
      weekly_rate_bdt: row.weekly_rate_bdt != null ? Number(row.weekly_rate_bdt) : null,
      monthly_rate_bdt: row.monthly_rate_bdt != null ? Number(row.monthly_rate_bdt) : null,
      extra_day_rate_bdt: row.extra_day_rate_bdt != null ? Number(row.extra_day_rate_bdt) : null,
      extra_hour_rate_bdt: row.extra_hour_rate_bdt != null ? Number(row.extra_hour_rate_bdt) : null,
      security_deposit_bdt: Number(row.security_deposit_bdt),
      delivery_charge_bdt: Number(row.delivery_charge_bdt),
      late_fee_per_hour_bdt: Number(row.late_fee_per_hour_bdt),
      images: imagesByVehicle.get(row.id) || [],
      ...statusInfo,
    });
  }

  return enriched;
}

export async function getVehicleBySlugOrId(slugOrId: string): Promise<Vehicle | null> {
  const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(slugOrId);
  const res = await dbQuery<Vehicle>(
    isUuid
      ? `SELECT * FROM vehicles WHERE id = $1 LIMIT 1`
      : `SELECT * FROM vehicles WHERE slug = $1 LIMIT 1`,
    [slugOrId]
  );
  const row = res.rows[0];
  if (!row) return null;

  const imgRes = await dbQuery<VehicleImage>(
    `SELECT * FROM vehicle_images WHERE vehicle_id = $1 ORDER BY is_primary DESC, sort_order ASC`,
    [row.id]
  );
  const statusInfo = await computeCurrentEffectiveStatus(row.id, row.operational_status);

  return {
    ...row,
    base_daily_rate_bdt: Number(row.base_daily_rate_bdt),
    weekly_rate_bdt: row.weekly_rate_bdt != null ? Number(row.weekly_rate_bdt) : null,
    monthly_rate_bdt: row.monthly_rate_bdt != null ? Number(row.monthly_rate_bdt) : null,
    extra_day_rate_bdt: row.extra_day_rate_bdt != null ? Number(row.extra_day_rate_bdt) : null,
    extra_hour_rate_bdt: row.extra_hour_rate_bdt != null ? Number(row.extra_hour_rate_bdt) : null,
    security_deposit_bdt: Number(row.security_deposit_bdt),
    delivery_charge_bdt: Number(row.delivery_charge_bdt),
    late_fee_per_hour_bdt: Number(row.late_fee_per_hour_bdt),
    images: imgRes.rows,
    ...statusInfo,
  };
}

export async function upsertVehicle(
  input: {
    id?: string;
    slug: string;
    name_en: string;
    name_bn: string;
    brand: string;
    model: string;
    year: number;
    category: Vehicle['category'];
    registration_number: string;
    color_en?: string;
    color_bn?: string;
    transmission: Vehicle['transmission'];
    fuel_type: Vehicle['fuel_type'];
    seats: number;
    luggage_capacity: number;
    mileage_limit_km_per_day?: number | null;
    base_daily_rate_bdt: number;
    weekly_rate_bdt?: number | null;
    monthly_rate_bdt?: number | null;
    extra_day_rate_bdt?: number | null;
    extra_hour_rate_bdt?: number | null;
    security_deposit_bdt: number;
    delivery_charge_bdt: number;
    late_fee_per_hour_bdt: number;
    chauffeur_available: boolean;
    self_drive_available: boolean;
    operational_status: Vehicle['operational_status'];
    is_featured: boolean;
    featured_order: number;
    description_en?: string;
    description_bn?: string;
    terms_en?: string;
    terms_bn?: string;
    features_en?: string[];
    features_bn?: string[];
    specs?: Record<string, string>;
    insurance_expiry?: string | null;
    registration_expiry?: string | null;
    fitness_expiry?: string | null;
    image_urls?: string[];
  },
  actorId: string
): Promise<{ id: string }> {
  return dbTransaction(async (tx) => {
    let vehicleId = input.id;
    if (vehicleId) {
      await tx.query(
        `UPDATE vehicles SET
          slug = $2, name_en = $3, name_bn = $4, brand = $5, model = $6, year = $7,
          category = $8, registration_number = $9, color_en = $10, color_bn = $11,
          transmission = $12, fuel_type = $13, seats = $14, luggage_capacity = $15,
          mileage_limit_km_per_day = $16, base_daily_rate_bdt = $17, weekly_rate_bdt = $18,
          monthly_rate_bdt = $19, extra_day_rate_bdt = $20, extra_hour_rate_bdt = $21,
          security_deposit_bdt = $22, delivery_charge_bdt = $23, late_fee_per_hour_bdt = $24,
          chauffeur_available = $25, self_drive_available = $26, operational_status = $27,
          is_featured = $28, featured_order = $29, description_en = $30, description_bn = $31,
          terms_en = $32, terms_bn = $33, features_en = $34::jsonb, features_bn = $35::jsonb,
          specs = $36::jsonb, insurance_expiry = $37, registration_expiry = $38, fitness_expiry = $39,
          archived_at = CASE WHEN $27 = 'archived' THEN now() ELSE NULL END
         WHERE id = $1`,
        [
          vehicleId, input.slug, input.name_en, input.name_bn, input.brand, input.model, input.year,
          input.category, input.registration_number, input.color_en || null, input.color_bn || null,
          input.transmission, input.fuel_type, input.seats, input.luggage_capacity,
          input.mileage_limit_km_per_day ?? null, input.base_daily_rate_bdt, input.weekly_rate_bdt ?? null,
          input.monthly_rate_bdt ?? null, input.extra_day_rate_bdt ?? null, input.extra_hour_rate_bdt ?? null,
          input.security_deposit_bdt, input.delivery_charge_bdt, input.late_fee_per_hour_bdt,
          input.chauffeur_available, input.self_drive_available, input.operational_status,
          input.is_featured, input.featured_order, input.description_en || null, input.description_bn || null,
          input.terms_en || null, input.terms_bn || null,
          JSON.stringify(input.features_en || []), JSON.stringify(input.features_bn || []),
          JSON.stringify(input.specs || {}),
          input.insurance_expiry || null, input.registration_expiry || null, input.fitness_expiry || null,
        ]
      );
    } else {
      const inserted = await tx.query<{ id: string }>(
        `INSERT INTO vehicles (
          slug, name_en, name_bn, brand, model, year, category, registration_number,
          color_en, color_bn, transmission, fuel_type, seats, luggage_capacity,
          mileage_limit_km_per_day, base_daily_rate_bdt, weekly_rate_bdt, monthly_rate_bdt,
          extra_day_rate_bdt, extra_hour_rate_bdt, security_deposit_bdt, delivery_charge_bdt,
          late_fee_per_hour_bdt, chauffeur_available, self_drive_available, operational_status,
          is_featured, featured_order, description_en, description_bn, terms_en, terms_bn,
          features_en, features_bn, specs, insurance_expiry, registration_expiry, fitness_expiry
        ) VALUES (
          $1, $2, $3, $4, $5, $6, $7, $8,
          $9, $10, $11, $12, $13, $14,
          $15, $16, $17, $18,
          $19, $20, $21, $22,
          $23, $24, $25, $26,
          $27, $28, $29, $30, $31, $32,
          $33::jsonb, $34::jsonb, $35::jsonb, $36, $37, $38
        ) RETURNING id`,
        [
          input.slug, input.name_en, input.name_bn, input.brand, input.model, input.year,
          input.category, input.registration_number, input.color_en || null, input.color_bn || null,
          input.transmission, input.fuel_type, input.seats, input.luggage_capacity,
          input.mileage_limit_km_per_day ?? null, input.base_daily_rate_bdt, input.weekly_rate_bdt ?? null,
          input.monthly_rate_bdt ?? null, input.extra_day_rate_bdt ?? null, input.extra_hour_rate_bdt ?? null,
          input.security_deposit_bdt, input.delivery_charge_bdt, input.late_fee_per_hour_bdt,
          input.chauffeur_available, input.self_drive_available, input.operational_status,
          input.is_featured, input.featured_order, input.description_en || null, input.description_bn || null,
          input.terms_en || null, input.terms_bn || null,
          JSON.stringify(input.features_en || []), JSON.stringify(input.features_bn || []),
          JSON.stringify(input.specs || {}),
          input.insurance_expiry || null, input.registration_expiry || null, input.fitness_expiry || null,
        ]
      );
      vehicleId = inserted.rows[0].id;
    }

    if (input.image_urls && input.image_urls.length > 0) {
      await tx.query('DELETE FROM vehicle_images WHERE vehicle_id = $1', [vehicleId]);
      for (let i = 0; i < input.image_urls.length; i++) {
        await tx.query(
          `INSERT INTO vehicle_images (vehicle_id, url, alt_en, alt_bn, is_primary, sort_order)
           VALUES ($1, $2, $3, $4, $5, $6)`,
          [vehicleId, input.image_urls[i], input.name_en, input.name_bn, i === 0, i + 1]
        );
      }
    }

    await tx.query(
      `INSERT INTO audit_logs (actor_id, actor_type, action, entity_type, entity_id, after_state)
       VALUES ($1, 'admin', $2, 'vehicles', $3, $4::jsonb)`,
      [
        actorId,
        input.id ? 'vehicle.updated' : 'vehicle.created',
        vehicleId,
        JSON.stringify({ slug: input.slug, name_en: input.name_en, operational_status: input.operational_status }),
      ]
    );

    return { id: vehicleId };
  });
}
