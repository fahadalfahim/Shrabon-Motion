import { dbQuery } from '@/lib/db/postgres';

export type ExpenseCategory =
  | 'fuel'
  | 'repairs'
  | 'servicing'
  | 'cleaning'
  | 'insurance'
  | 'registration'
  | 'driver_cost'
  | 'other';

export async function listExpenses(vehicleId?: string) {
  const res = await dbQuery(
    `SELECT e.*, v.name_en AS vehicle_name_en
     FROM expenses e
     LEFT JOIN vehicles v ON v.id = e.vehicle_id
     WHERE ($1::uuid IS NULL OR e.vehicle_id = $1::uuid)
     ORDER BY e.expense_date DESC, e.created_at DESC
     LIMIT 200`,
    [vehicleId || null]
  );
  return res.rows;
}

export async function createExpense(input: {
  vehicleId?: string | null;
  category: ExpenseCategory;
  title: string;
  amountBdt: number;
  expenseDate: string;
  vendor?: string;
  notes?: string;
  actorId: string;
}) {
  const res = await dbQuery<{ id: string }>(
    `INSERT INTO expenses (vehicle_id, category, title, amount_bdt, expense_date, vendor, notes, recorded_by)
     VALUES ($1, $2, $3, $4, $5::date, $6, $7, $8)
     RETURNING id`,
    [
      input.vehicleId || null,
      input.category,
      input.title.trim(),
      input.amountBdt,
      input.expenseDate,
      input.vendor?.trim() || null,
      input.notes?.trim() || null,
      input.actorId,
    ]
  );
  await dbQuery(
    `INSERT INTO audit_logs (actor_id, actor_type, action, entity_type, entity_id, after_state)
     VALUES ($1, 'admin', 'expense.created', 'expenses', $2, $3::jsonb)`,
    [input.actorId, res.rows[0].id, JSON.stringify({ title: input.title, amount_bdt: input.amountBdt, category: input.category })]
  );
  return res.rows[0];
}
