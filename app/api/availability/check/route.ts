import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { apiError } from '@/lib/http/api';
import { entityIdSchema } from '@/lib/validation/ids';
import { checkVehicleAvailability } from '@/modules/availability/service';
import { calculateServerSidePrice } from '@/modules/pricing/calculator';

const checkSchema = z.object({
  vehicleId: entityIdSchema,
  pickupDatetime: z.string().min(8),
  returnDatetime: z.string().min(8),
  deliveryPreference: z
    .enum(['pickup_hub', 'dhaka_delivery', 'airport_pickup', 'chauffeur_included'])
    .default('pickup_hub'),
  driveMode: z.enum(['with_driver', 'self_drive']).default('with_driver'),
  couponCode: z.string().max(40).optional().nullable(),
});

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = checkSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.issues[0]?.message || 'Invalid request' }, { status: 400 });
    }

    const pickup = new Date(parsed.data.pickupDatetime);
    const ret = new Date(parsed.data.returnDatetime);
    if (Number.isNaN(pickup.getTime()) || Number.isNaN(ret.getTime())) {
      return NextResponse.json({ error: 'Invalid date format.' }, { status: 400 });
    }
    if (ret <= pickup) {
      return NextResponse.json(
        {
          availability: {
            available: false,
            conflict_type: 'invalid_range',
            reason: 'Return date/time must be after pickup date/time.',
          },
          price: null,
        },
        { status: 200 }
      );
    }

    const [availability, price] = await Promise.all([
      checkVehicleAvailability({
        vehicleId: parsed.data.vehicleId,
        pickupDatetime: pickup,
        returnDatetime: ret,
      }),
      calculateServerSidePrice({
        vehicleId: parsed.data.vehicleId,
        pickupDatetime: pickup,
        returnDatetime: ret,
        deliveryPreference: parsed.data.deliveryPreference,
        driveMode: parsed.data.driveMode,
        couponCode: parsed.data.couponCode,
      }),
    ]);

    return NextResponse.json({ availability, price });
  } catch (err) {
    return apiError(err);
  }
}
