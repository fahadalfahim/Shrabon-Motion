import { dbQuery } from '@/lib/db/postgres';

export async function listCustomers(search?: string, includeArchived = false) {
  const conds: string[] = [];
  const vals: unknown[] = [];

  if (!includeArchived) {
    conds.push(`c.is_archived = false`);
  }
  if (search?.trim()) {
    vals.push(`%${search.trim()}%`);
    const idx = vals.length;
    conds.push(`(c.full_name ILIKE $${idx} OR c.phone ILIKE $${idx} OR c.phone_normalized ILIKE $${idx})`);
  }

  const where = conds.length ? `WHERE ${conds.join(' AND ')}` : '';
  const res = await dbQuery(
    `SELECT c.*,
            COUNT(b.id)::integer AS booking_count,
            COALESCE(SUM(CASE WHEN b.status IN ('confirmed','active','completed') THEN b.paid_rental_bdt ELSE 0 END), 0)::numeric AS total_paid_bdt
     FROM customers c
     LEFT JOIN bookings b ON b.customer_id = c.id
     ${where}
     GROUP BY c.id
     ORDER BY c.created_at DESC
     LIMIT 200`,
    vals
  );
  return res.rows;
}

export async function updateCustomer(
  customerId: string,
  patch: {
    full_name?: string;
    phone?: string;
    email?: string | null;
    driving_license_number?: string | null;
    nid_or_passport?: string | null;
    address?: string | null;
    notes?: string | null;
    is_archived?: boolean;
  },
  actorId: string
) {
  await dbQuery(
    `UPDATE customers
     SET full_name = COALESCE($2, full_name),
         phone = COALESCE($3, phone),
         email = COALESCE($4, email),
         driving_license_number = COALESCE($5, driving_license_number),
         nid_or_passport = COALESCE($6, nid_or_passport),
         address = COALESCE($7, address),
         notes = COALESCE($8, notes),
         is_archived = COALESCE($9, is_archived),
         archived_at = CASE WHEN $9 = true THEN now() WHEN $9 = false THEN NULL ELSE archived_at END
     WHERE id = $1`,
    [
      customerId,
      patch.full_name ?? null,
      patch.phone ?? null,
      patch.email ?? null,
      patch.driving_license_number ?? null,
      patch.nid_or_passport ?? null,
      patch.address ?? null,
      patch.notes ?? null,
      patch.is_archived ?? null,
    ]
  );

  await dbQuery(
    `INSERT INTO audit_logs (actor_id, actor_type, action, entity_type, entity_id, after_state)
     VALUES ($1, 'admin', 'customer.updated', 'customers', $2, $3::jsonb)`,
    [actorId, customerId, JSON.stringify(patch)]
  );
}
