import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { requireAdminSession } from '@/lib/auth/admin-session';
import { apiError } from '@/lib/http/api';
import { entityIdSchema } from '@/lib/validation/ids';
import {
  createFleetAvailabilityBlock,
  createVehicleAvailabilityBlock,
  getAvailabilityCalendarData,
  releaseFleetBlock,
  releaseVehicleBlock,
} from '@/modules/availability/service';
import { dispatchAdminNotification } from '@/modules/notifications/dispatcher';

const createBlockSchema = z.discriminatedUnion('scope', [
  z.object({
    scope: z.literal('vehicle'),
    vehicleId: entityIdSchema,
    startDatetime: z.string().min(8),
    endDatetime: z.string().nullable().optional(),
    isIndefinite: z.boolean().default(false),
    blockType: z.enum(['manual_block', 'maintenance', 'unavailable_until', 'reserved_offline']),
    reason: z.string().min(2).max(300),
  }),
  z.object({
    scope: z.literal('fleet'),
    startDatetime: z.string().min(8),
    endDatetime: z.string().nullable().optional(),
    isIndefinite: z.boolean().default(false),
    blockType: z.enum(['fleet_shutdown', 'holiday', 'emergency', 'maintenance']).default('fleet_shutdown'),
    reason: z.string().min(2).max(300),
  }),
]);

export async function GET(req: NextRequest) {
  try {
    await requireAdminSession('vehicles.read');
    const sp = req.nextUrl.searchParams;
    const now = new Date();
    const rangeStart = sp.get('start') ? new Date(sp.get('start')!) : new Date(now.getFullYear(), now.getMonth(), 1);
    const rangeEnd = sp.get('end') ? new Date(sp.get('end')!) : new Date(now.getFullYear(), now.getMonth() + 2, 0);
    const vehicleId = sp.get('vehicleId') && sp.get('vehicleId') !== 'all' ? sp.get('vehicleId')! : undefined;

    const data = await getAvailabilityCalendarData({ rangeStart, rangeEnd, vehicleId });
    return NextResponse.json(data);
  } catch (err) {
    return apiError(err);
  }
}

export async function POST(req: NextRequest) {
  try {
    const session = await requireAdminSession('availability.manage');
    const body = await req.json();
    const parsed = createBlockSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.issues[0]?.message || 'Invalid block input' }, { status: 400 });
    }

    const start = new Date(parsed.data.startDatetime);
    const end = parsed.data.endDatetime ? new Date(parsed.data.endDatetime) : null;
    if (!parsed.data.isIndefinite && (!end || end <= start)) {
      return NextResponse.json({ error: 'End date/time must be after start date/time unless indefinite.' }, { status: 400 });
    }

    if (parsed.data.scope === 'vehicle') {
      const out = await createVehicleAvailabilityBlock({
        vehicleId: parsed.data.vehicleId,
        startDatetime: start,
        endDatetime: end,
        isIndefinite: parsed.data.isIndefinite,
        blockType: parsed.data.blockType,
        reason: parsed.data.reason,
        actorId: session.id,
      });
      await dispatchAdminNotification({
        eventType: 'availability_changed',
        title: 'Vehicle Availability Blocked',
        body: `${parsed.data.reason} (${parsed.data.isIndefinite ? 'Indefinite' : `Until ${end?.toLocaleDateString()}`})`,
        deepLink: '/admin/availability',
        vehicleId: parsed.data.vehicleId,
      }).catch(() => {});
      return NextResponse.json(out, { status: 201 });
    }

    const out = await createFleetAvailabilityBlock({
      startDatetime: start,
      endDatetime: end,
      isIndefinite: parsed.data.isIndefinite,
      blockType: parsed.data.blockType,
      reason: parsed.data.reason,
      actorId: session.id,
    });
    await dispatchAdminNotification({
      eventType: 'availability_changed',
      title: 'Global Fleet Availability Blocked',
      body: `Fleet blocked: ${parsed.data.reason}`,
      deepLink: '/admin/availability',
    }).catch(() => {});
    return NextResponse.json(out, { status: 201 });
  } catch (err) {
    return apiError(err);
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const session = await requireAdminSession('availability.manage');
    const sp = req.nextUrl.searchParams;
    const scope = sp.get('scope');
    const id = sp.get('id');
    if (!id || (scope !== 'vehicle' && scope !== 'fleet')) {
      return NextResponse.json({ error: 'Valid scope and block id are required.' }, { status: 400 });
    }

    if (scope === 'vehicle') {
      await releaseVehicleBlock(id, session.id);
    } else {
      await releaseFleetBlock(id, session.id);
    }
    return NextResponse.json({ ok: true });
  } catch (err) {
    return apiError(err);
  }
}
