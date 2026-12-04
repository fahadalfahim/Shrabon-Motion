import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { requireAdminSession } from '@/lib/auth/admin-session';
import { apiError } from '@/lib/http/api';
import { entityIdSchema } from '@/lib/validation/ids';
import {
  extendPendingHold,
  rescheduleBookingDates,
  transitionBookingStatus,
} from '@/modules/bookings/service';

const actionSchema = z.discriminatedUnion('action', [
  z.object({
    action: z.literal('status'),
    toStatus: z.enum([
      'pending',
      'under_review',
      'approved',
      'confirmed',
      'active',
      'completed',
      'rejected',
      'cancelled',
    ]),
    reason: z.string().max(500).optional(),
    lateFeeBdt: z.coerce.number().min(0).optional(),
    actualReturnDatetime: z.string().optional(),
  }),
  z.object({
    action: z.literal('reschedule'),
    newVehicleId: entityIdSchema.optional(),
    pickupDatetime: z.string().min(8),
    returnDatetime: z.string().min(8),
    reason: z.string().max(500).optional(),
  }),
  z.object({
    action: z.literal('extend_hold'),
    addMinutes: z.coerce.number().int().min(5).max(1440).default(30),
  }),
]);

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const session = await requireAdminSession('bookings.manage');
    const { id } = await context.params;
    const body = await req.json();
    const parsed = actionSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.issues[0]?.message || 'Invalid booking update' }, { status: 400 });
    }

    if (parsed.data.action === 'status') {
      if (['approved', 'confirmed', 'rejected'].includes(parsed.data.toStatus)) {
        await requireAdminSession('bookings.approve');
      }
      const res = await transitionBookingStatus({
        bookingId: id,
        toStatus: parsed.data.toStatus,
        actorId: session.id,
        reason: parsed.data.reason,
        lateFeeBdt: parsed.data.lateFeeBdt,
        actualReturnDatetime: parsed.data.actualReturnDatetime
          ? new Date(parsed.data.actualReturnDatetime)
          : undefined,
      });
      return NextResponse.json(res);
    }

    if (parsed.data.action === 'reschedule') {
      const res = await rescheduleBookingDates({
        bookingId: id,
        newVehicleId: parsed.data.newVehicleId,
        pickupDatetime: new Date(parsed.data.pickupDatetime),
        returnDatetime: new Date(parsed.data.returnDatetime),
        actorId: session.id,
        reason: parsed.data.reason,
      });
      return NextResponse.json(res);
    }

    const res = await extendPendingHold(id, parsed.data.addMinutes, session.id);
    return NextResponse.json(res);
  } catch (err) {
    return apiError(err);
  }
}
