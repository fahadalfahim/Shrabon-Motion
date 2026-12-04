import { NextRequest, NextResponse } from 'next/server';
import { apiError } from '@/lib/http/api';
import { getGuestBookingByTrackingToken } from '@/modules/bookings/service';

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ token: string }> }
) {
  try {
    const { token } = await context.params;
    const data = await getGuestBookingByTrackingToken(token);
    if (!data) {
      return NextResponse.json({ error: 'Booking tracking link is invalid or expired.' }, { status: 404 });
    }
    return NextResponse.json(data);
  } catch (err) {
    return apiError(err);
  }
}
