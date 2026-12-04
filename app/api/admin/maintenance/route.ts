import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { requireAdminSession } from '@/lib/auth/admin-session';
import { apiError } from '@/lib/http/api';
import { entityIdSchema } from '@/lib/validation/ids';
import {
  completeMaintenanceRecord,
  createMaintenanceRecord,
  listMaintenanceRecords,
} from '@/modules/maintenance/service';

const createSchema = z.object({
  vehicleId: entityIdSchema,
  maintenanceType: z.enum(['scheduled_service', 'unscheduled_repair', 'inspection', 'tire_brake', 'bodywork']),
  title: z.string().min(2).max(180),
  description: z.string().max(600).optional(),
  startDatetime: z.string().min(8),
  endDatetime: z.string().nullable().optional(),
  costBdt: z.coerce.number().min(0).default(0),
  odometerKm: z.coerce.number().int().nullable().optional(),
  nextServiceDueDate: z.string().nullable().optional(),
  workshopName: z.string().max(120).optional(),
});

export async function GET(req: NextRequest) {
  try {
    await requireAdminSession('vehicles.read');
    const vehicleId = req.nextUrl.searchParams.get('vehicleId') || undefined;
    const records = await listMaintenanceRecords(vehicleId);
    return NextResponse.json({ records });
  } catch (err) {
    return apiError(err);
  }
}

export async function POST(req: NextRequest) {
  try {
    const session = await requireAdminSession('maintenance.write');
    const body = await req.json();
    const parsed = createSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.issues[0]?.message || 'Invalid maintenance payload' }, { status: 400 });
    }
    const created = await createMaintenanceRecord({
      ...parsed.data,
      startDatetime: new Date(parsed.data.startDatetime),
      endDatetime: parsed.data.endDatetime ? new Date(parsed.data.endDatetime) : null,
      actorId: session.id,
    });
    return NextResponse.json(created, { status: 201 });
  } catch (err) {
    return apiError(err);
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const session = await requireAdminSession('maintenance.write');
    const body = (await req.json()) as { maintenanceId?: string };
    if (!body.maintenanceId) {
      return NextResponse.json({ error: 'maintenanceId is required.' }, { status: 400 });
    }
    const res = await completeMaintenanceRecord(body.maintenanceId, session.id);
    return NextResponse.json(res);
  } catch (err) {
    return apiError(err);
  }
}
