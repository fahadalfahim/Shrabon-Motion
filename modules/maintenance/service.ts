import { dbQuery, dbTransaction } from '@/lib/db/postgres';
import { dispatchAdminNotification } from '@/modules/notifications/dispatcher';

export async function listMaintenanceRecords(vehicleId?: string) {
  const res = await dbQuery(
    `SELECT m.*, v.name_en AS vehicle_name_en, v.registration_number
     FROM maintenance_records m
     JOIN vehicles v ON v.id = m.vehicle_id
     WHERE ($1::uuid IS NULL OR m.vehicle_id = $1::uuid)
     ORDER BY m.is_completed ASC, m.start_datetime DESC`,
    [vehicleId || null]
  );
  return res.rows;
}

export async function createMaintenanceRecord(input: {
  vehicleId: string;
  maintenanceType: 'scheduled_service' | 'unscheduled_repair' | 'inspection' | 'tire_brake' | 'bodywork';
  title: string;
  description?: string;
  startDatetime: Date;
  endDatetime?: Date | null;
  costBdt: number;
  odometerKm?: number | null;
  nextServiceDueDate?: string | null;
  workshopName?: string;
  actorId: string;
}) {
  const created = await dbTransaction(async (tx) => {
    // Check for conflicting confirmed bookings via atomic block creation
    const blockRes = await tx.query<{ result: { block_id: string } }>(
      `SELECT create_vehicle_block_atomic($1::uuid, $2::timestamptz, $3::timestamptz, $4::boolean, 'maintenance', $5::text, $6::uuid) AS result`,
      [
        input.vehicleId,
        input.startDatetime.toISOString(),
        input.endDatetime ? input.endDatetime.toISOString() : null,
        !input.endDatetime,
        `Maintenance: ${input.title}`,
        input.actorId,
      ]
    );
    const blockId = blockRes.rows[0].result.block_id;

    let expenseId: string | null = null;
    if (input.costBdt > 0) {
      const expRes = await tx.query<{ id: string }>(
        `INSERT INTO expenses (vehicle_id, category, title, amount_bdt, expense_date, vendor, recorded_by)
         VALUES ($1, $2, $3, $4, $5::date, $6, $7)
         RETURNING id`,
        [
          input.vehicleId,
          input.maintenanceType === 'unscheduled_repair' ? 'repairs' : 'servicing',
          input.title,
          input.costBdt,
          input.startDatetime.toISOString().slice(0, 10),
          input.workshopName || null,
          input.actorId,
        ]
      );
      expenseId = expRes.rows[0].id;
    }

    const maintRes = await tx.query<{ id: string }>(
      `INSERT INTO maintenance_records (
        vehicle_id, maintenance_type, title, description, start_datetime, end_datetime,
        is_completed, cost_bdt, odometer_km, next_service_due_date, availability_block_id,
        expense_id, workshop_name, created_by
      ) VALUES ($1, $2, $3, $4, $5, $6, false, $7, $8, $9, $10, $11, $12, $13)
      RETURNING id`,
      [
        input.vehicleId,
        input.maintenanceType,
        input.title,
        input.description || null,
        input.startDatetime.toISOString(),
        input.endDatetime ? input.endDatetime.toISOString() : null,
        input.costBdt,
        input.odometerKm ?? null,
        input.nextServiceDueDate || null,
        blockId,
        expenseId,
        input.workshopName || null,
        input.actorId,
      ]
    );

    return { maintenanceId: maintRes.rows[0].id, blockId, expenseId };
  });

  try {
    await dispatchAdminNotification({
      eventType: 'maintenance_reminder',
      title: 'Vehicle Scheduled for Maintenance',
      body: `${input.title} — vehicle availability automatically blocked.`,
      deepLink: `/admin/maintenance`,
      vehicleId: input.vehicleId,
    });
  } catch (err) {
    console.error('Maintenance notification warning:', err);
  }

  return created;
}

export async function completeMaintenanceRecord(maintenanceId: string, actorId: string) {
  return dbTransaction(async (tx) => {
    const res = await tx.query<{ id: string; availability_block_id: string | null }>(
      `UPDATE maintenance_records
       SET is_completed = true, end_datetime = COALESCE(end_datetime, now())
       WHERE id = $1
       RETURNING id, availability_block_id`,
      [maintenanceId]
    );
    const rec = res.rows[0];
    if (!rec) throw new Error('Maintenance record not found.');

    if (rec.availability_block_id) {
      await tx.query(
        `UPDATE vehicle_availability_blocks
         SET is_active = false, released_by = $2, released_at = now()
         WHERE id = $1`,
        [rec.availability_block_id, actorId]
      );
    }

    await tx.query(
      `INSERT INTO audit_logs (actor_id, actor_type, action, entity_type, entity_id)
       VALUES ($1, 'admin', 'maintenance.completed', 'maintenance_records', $2)`,
      [actorId, maintenanceId]
    );
    return { ok: true };
  });
}
