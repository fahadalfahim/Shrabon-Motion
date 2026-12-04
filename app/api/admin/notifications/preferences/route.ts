import { NextRequest, NextResponse } from 'next/server';
import { requireAdminSession } from '@/lib/auth/admin-session';
import { dbQuery } from '@/lib/db/postgres';
import { apiError } from '@/lib/http/api';

export async function GET() {
  try {
    const session = await requireAdminSession();
    const res = await dbQuery(
      `SELECT * FROM notification_preferences WHERE profile_id = $1 LIMIT 1`,
      [session.id]
    );
    return NextResponse.json({ preferences: res.rows[0] || null });
  } catch (err) {
    return apiError(err);
  }
}

export async function PUT(req: NextRequest) {
  try {
    const session = await requireAdminSession();
    const body = (await req.json()) as Record<string, boolean>;
    await dbQuery(
      `INSERT INTO notification_preferences (
        profile_id, push_enabled, email_enabled, whatsapp_enabled, sms_enabled,
        notify_new_booking, notify_booking_status, notify_payment,
        notify_overdue_return, notify_maintenance, notify_availability
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)
      ON CONFLICT (profile_id) DO UPDATE SET
        push_enabled = EXCLUDED.push_enabled,
        email_enabled = EXCLUDED.email_enabled,
        whatsapp_enabled = EXCLUDED.whatsapp_enabled,
        sms_enabled = EXCLUDED.sms_enabled,
        notify_new_booking = EXCLUDED.notify_new_booking,
        notify_booking_status = EXCLUDED.notify_booking_status,
        notify_payment = EXCLUDED.notify_payment,
        notify_overdue_return = EXCLUDED.notify_overdue_return,
        notify_maintenance = EXCLUDED.notify_maintenance,
        notify_availability = EXCLUDED.notify_availability`,
      [
        session.id,
        body.push_enabled ?? true,
        body.email_enabled ?? true,
        body.whatsapp_enabled ?? false,
        body.sms_enabled ?? false,
        body.notify_new_booking ?? true,
        body.notify_booking_status ?? true,
        body.notify_payment ?? true,
        body.notify_overdue_return ?? true,
        body.notify_maintenance ?? true,
        body.notify_availability ?? true,
      ]
    );
    return NextResponse.json({ ok: true });
  } catch (err) {
    return apiError(err);
  }
}
