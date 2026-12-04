import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { requireAdminSession } from '@/lib/auth/admin-session';
import { apiError } from '@/lib/http/api';
import { entityIdSchema } from '@/lib/validation/ids';
import { createExpense, listExpenses } from '@/modules/expenses/service';

const expenseSchema = z.object({
  vehicleId: entityIdSchema.nullable().optional(),
  category: z.enum(['fuel', 'repairs', 'servicing', 'cleaning', 'insurance', 'registration', 'driver_cost', 'other']),
  title: z.string().min(2).max(160),
  amountBdt: z.coerce.number().min(0),
  expenseDate: z.string().min(8),
  vendor: z.string().max(120).optional(),
  notes: z.string().max(500).optional(),
});

export async function GET(req: NextRequest) {
  try {
    await requireAdminSession('reports.read');
    const vehicleId = req.nextUrl.searchParams.get('vehicleId') || undefined;
    const expenses = await listExpenses(vehicleId);
    return NextResponse.json({ expenses });
  } catch (err) {
    return apiError(err);
  }
}

export async function POST(req: NextRequest) {
  try {
    const session = await requireAdminSession('expenses.write');
    const body = await req.json();
    const parsed = expenseSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.issues[0]?.message || 'Invalid expense input' }, { status: 400 });
    }
    const created = await createExpense({ ...parsed.data, actorId: session.id });
    return NextResponse.json(created, { status: 201 });
  } catch (err) {
    return apiError(err);
  }
}
