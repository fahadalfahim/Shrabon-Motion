import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { requireAdminSession } from '@/lib/auth/admin-session';
import { apiError } from '@/lib/http/api';
import { entityIdSchema } from '@/lib/validation/ids';
import { checkRateLimit } from '@/lib/security/tokens';
import { listBookingsForAdmin, submitGuestBooking } from '@/modules/bookings/service';

const createBookingSchema = z.object({
  vehicleId: entityIdSchema,
  pickupDatetime: z.string().min(8),
  returnDatetime: z.string().min(8),
  pickupLocation: z.string().min(2).max(200),
  dropoffLocation: z.string().max(200).optional(),
  deliveryPreference: z
    .enum(['pickup_hub', 'dhaka_delivery', 'airport_pickup', 'chauffeur_included'])
    .default('pickup_hub'),
  driveMode: z.enum(['with_driver', 'self_drive']).default('with_driver'),
  customerName: z.string().min(2).max(120),
  customerPhone: z.string().min(8).max(30),
  customerEmail: z.string().email().optional().or(z.literal('')),
  drivingLicenseDetails: z.string().max(120).optional(),
  handoverPreferenceNote: z.string().max(300).optional(),
  customerNotes: z.string().max(1000).optional(),
  couponCode: z.string().max(40).optional(),
  companyWebsite: z.string().max(200).optional(),
  mfsPayment: z
    .object({
      method: z.enum(['bkash', 'nagad', 'rocket']),
      paymentCategory: z.enum(['rental', 'security_deposit']).default('rental'),
      amountBdt: z.coerce.number().positive(),
      senderPhone: z.string().min(8).max(30),
      transactionId: z.string().min(4).max(64),
    })
    .optional(),
});

export async function GET(req: NextRequest) {
  try {
    await requireAdminSession('bookings.read');
    const sp = req.nextUrl.searchParams;
    const bookings = await listBookingsForAdmin({
      status: sp.get('status') || undefined,
      vehicleId: sp.get('vehicleId') || undefined,
      search: sp.get('search') || undefined,
    });
    return NextResponse.json({ bookings });
  } catch (err) {
    return apiError(err);
  }
}

export async function POST(req: NextRequest) {
  try {
    const ip = req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'local';
    const rl = checkRateLimit(`guest-booking:${ip}`, 15, 60_000);
    if (!rl.allowed) {
      return NextResponse.json(
        { error: 'Too many booking attempts. Please wait a minute before retrying.' },
        { status: 429 }
      );
    }

    const body = await req.json();
    const parsed = createBookingSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || 'Please check all required booking fields.' },
        { status: 400 }
      );
    }

    if (parsed.data.companyWebsite && parsed.data.companyWebsite.trim().length > 0) {
      return NextResponse.json({ error: 'Invalid booking request.' }, { status: 400 });
    }
    if (parsed.data.customerPhone.replace(/\D/g, '').length < 8) {
      return NextResponse.json(
        { error: 'Please provide a valid mobile number with at least 8 digits.' },
        { status: 400 }
      );
    }

    const pickup = new Date(parsed.data.pickupDatetime);
    const ret = new Date(parsed.data.returnDatetime);
    if (Number.isNaN(pickup.getTime()) || Number.isNaN(ret.getTime()) || ret <= pickup) {
      return NextResponse.json(
        { error: 'Return date/time must be strictly after pickup date/time.' },
        { status: 400 }
      );
    }

    const result = await submitGuestBooking({
      vehicleId: parsed.data.vehicleId,
      pickupDatetime: pickup,
      returnDatetime: ret,
      pickupLocation: parsed.data.pickupLocation,
      dropoffLocation: parsed.data.dropoffLocation,
      deliveryPreference: parsed.data.deliveryPreference,
      driveMode: parsed.data.driveMode,
      customerName: parsed.data.customerName,
      customerPhone: parsed.data.customerPhone,
      customerEmail: parsed.data.customerEmail || undefined,
      drivingLicenseDetails: parsed.data.drivingLicenseDetails,
      handoverPreferenceNote: parsed.data.handoverPreferenceNote || undefined,
      customerNotes: parsed.data.customerNotes,
      couponCode: parsed.data.couponCode,
      mfsPayment: parsed.data.mfsPayment,
    });

    return NextResponse.json(result, { status: 201 });
  } catch (err) {
    return apiError(err);
  }
}
