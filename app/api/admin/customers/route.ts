import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { requireAdminSession } from '@/lib/auth/admin-session';
import { apiError } from '@/lib/http/api';
import { entityIdSchema } from '@/lib/validation/ids';
import { listCustomers, updateCustomer } from '@/modules/customers/service';

const updateCustomerSchema = z.object({
  id: entityIdSchema,
  full_name: z.string().min(2).max(120).optional(),
  phone: z.string().min(6).max(30).optional(),
  email: z.string().email().nullable().optional(),
  driving_license_number: z.string().max(120).nullable().optional(),
  nid_or_passport: z.string().max(120).nullable().optional(),
  address: z.string().max(400).nullable().optional(),
  notes: z.string().max(1000).nullable().optional(),
  is_archived: z.boolean().optional(),
});

export async function GET(req: NextRequest) {
  try {
    await requireAdminSession('customers.read');
    const sp = req.nextUrl.searchParams;
    const customers = await listCustomers(
      sp.get('search') || undefined,
      sp.get('includeArchived') === 'true'
    );
    return NextResponse.json({ customers });
  } catch (err) {
    return apiError(err);
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const session = await requireAdminSession('customers.write');
    const body = await req.json();
    const parsed = updateCustomerSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.issues[0]?.message || 'Invalid customer payload.' }, { status: 400 });
    }
    const { id, ...patch } = parsed.data;
    await updateCustomer(id, patch, session.id);
    return NextResponse.json({ ok: true });
  } catch (err) {
    return apiError(err);
  }
}
