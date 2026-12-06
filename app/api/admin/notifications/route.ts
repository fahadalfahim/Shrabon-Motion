import { NextRequest, NextResponse } from 'next/server';
import { requireAdminSession } from '@/lib/auth/admin-session';
import { dbQuery } from '@/lib/db/postgres';
import { apiError } from '@/lib/http/api';
import {
  dispatchAdminNotification,
  getNotificationProviderStatus,
} from '@/modules/notifications/dispatcher';

export async function GET() {
  try {
    const session = await requireAdminSession();
    const [notifications, deliveries, devices] = await Promise.all([
      dbQuery(
        `SELECT * FROM notifications
         WHERE recipient_profile_id = $1
         ORDER BY created_at DESC
         LIMIT 100`,
        [session.id]
      ),
      dbQuery(
        `SELECT nd.*, n.title, n.event_type
         FROM notification_deliveries nd
         JOIN notifications n ON n.id = nd.notification_id
         WHERE n.recipient_profile_id = $1
         ORDER BY nd.created_at DESC
         LIMIT 100`,
        [session.id]
      ),
      dbQuery(
        `SELECT id, channel, device_label, platform, is_active, last_success_at, last_error, failure_count, created_at
         FROM notification_devices
         WHERE profile_id = $1
         ORDER BY created_at DESC`,
        [session.id]
      ),
    ]);

    return NextResponse.json({
      notifications: notifications.rows,
      deliveries: deliveries.rows,
      devices: devices.rows,
      providers: getNotificationProviderStatus(),
    });
  } catch (err) {
    return apiError(err);
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const session = await requireAdminSession();
    const body = (await req.json()) as { notificationId?: string; markAll?: boolean };
    if (body.markAll) {
      await dbQuery(
        `UPDATE notifications SET is_read = true, read_at = now()
         WHERE recipient_profile_id = $1 AND is_read = false`,
        [session.id]
      );
    } else if (body.notificationId) {
      await dbQuery(
        `UPDATE notifications SET is_read = true, read_at = now()
         WHERE id = $1 AND recipient_profile_id = $2`,
        [body.notificationId, session.id]
      );
    }
    return NextResponse.json({ ok: true });
  } catch (err) {
    return apiError(err);
  }
}

export async function POST() {
  try {
    await requireAdminSession('notifications.manage');
    const result = await dispatchAdminNotification({
      eventType: 'new_booking',
      title: 'Test Alert — Ventures Travel Push Verification',
      body: 'Real server-side push verification triggered from Admin Notifications Center.',
      deepLink: '/admin/notifications',
    });
    return NextResponse.json(result);
  } catch (err) {
    return apiError(err);
  }
}
