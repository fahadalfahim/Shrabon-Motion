import { NextRequest, NextResponse } from 'next/server';
import { isSupportedPushEndpoint } from '@/lib/security/push-endpoint';
import { z } from 'zod';
import { requireAdminSession } from '@/lib/auth/admin-session';
import { dbQuery } from '@/lib/db/postgres';
import { apiError } from '@/lib/http/api';

const registerSchema = z.object({
  channel: z.enum(['web_push', 'fcm', 'onesignal']).default('web_push'),
  deviceLabel: z.string().max(120).optional(),
  platform: z.string().max(80).optional(),
  endpoint: z.string().min(8).max(2048),
  subscriptionJson: z.record(z.string(), z.unknown()).optional(),
  fcmToken: z.string().optional(),
});

export async function POST(req: NextRequest) {
  try {
    const session = await requireAdminSession();
    const body = await req.json();
    const parsed = registerSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: 'Invalid push subscription payload.' }, { status: 400 });
    }

    if (parsed.data.channel === 'web_push' && (
      !isSupportedPushEndpoint(parsed.data.endpoint) ||
      parsed.data.subscriptionJson?.endpoint !== parsed.data.endpoint
    )) {
      return NextResponse.json({ error: 'Unsupported browser push subscription.' }, { status: 400 });
    }
    const res = await dbQuery<{ id: string }>(
      `INSERT INTO notification_devices (
        profile_id, channel, device_label, platform, endpoint, subscription_json, fcm_token, is_active, failure_count
      ) VALUES ($1, $2, $3, $4, $5, $6::jsonb, $7, true, 0)
      ON CONFLICT (endpoint) DO UPDATE
        SET profile_id = EXCLUDED.profile_id,
            device_label = EXCLUDED.device_label,
            platform = EXCLUDED.platform,
            subscription_json = EXCLUDED.subscription_json,
            fcm_token = EXCLUDED.fcm_token,
            is_active = true,
            failure_count = 0,
            last_error = NULL
        WHERE notification_devices.profile_id = EXCLUDED.profile_id
      RETURNING id`,
      [
        session.id,
        parsed.data.channel,
        parsed.data.deviceLabel || 'Admin Browser',
        parsed.data.platform || 'web',
        parsed.data.endpoint,
        parsed.data.subscriptionJson ? JSON.stringify(parsed.data.subscriptionJson) : null,
        parsed.data.fcmToken || null,
      ]
    );

    if (!res.rows.length) {
      return NextResponse.json({ error: 'Device registration unavailable.' }, { status: 409 });
    }
    return NextResponse.json({ deviceId: res.rows[0].id }, { status: 201 });
  } catch (err) {
    return apiError(err);
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const session = await requireAdminSession();
    const id = req.nextUrl.searchParams.get('id');
    if (!id) {
      return NextResponse.json({ error: 'Device id required.' }, { status: 400 });
    }
    await dbQuery(`DELETE FROM notification_devices WHERE id = $1 AND profile_id = $2`, [id, session.id]);
    return NextResponse.json({ ok: true });
  } catch (err) {
    return apiError(err);
  }
}
