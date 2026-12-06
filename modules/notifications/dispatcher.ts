import crypto from 'node:crypto';
import type { PushSubscription } from 'web-push';
import { getRuntimeEnvVar } from '@/lib/config/runtime-env';
import { dbQuery } from '@/lib/db/postgres';
import { isSupportedPushEndpoint } from '@/lib/security/push-endpoint';
import { sendWebPushEdge } from '@/lib/push/vapid-edge';

async function getWebPush() {
  try {
    const wpName = 'web-push';
    const mod = (await import(/* @vite-ignore */ wpName)) as unknown as {
      default?: typeof import('web-push');
    } & typeof import('web-push');
    return mod.default && typeof mod.default.setVapidDetails === 'function' ? mod.default : mod;
  } catch {
    return null;
  }
}

export interface NotificationDispatchInput {
  eventType:
    | 'new_booking'
    | 'booking_approved'
    | 'booking_confirmed'
    | 'booking_cancelled'
    | 'payment_received'
    | 'payment_due'
    | 'return_due'
    | 'overdue_return'
    | 'maintenance_reminder'
    | 'availability_changed';
  title: string;
  body: string;
  deepLink: string;
  bookingId?: string | null;
  vehicleId?: string | null;
}

export interface ProviderStatusReport {
  webPushConfigured: boolean;
  vapidPublicKey: string | null;
  fcmConfigured: boolean;
  oneSignalConfigured: boolean;
  emailConfigured: boolean;
  whatsappConfigured: boolean;
}

export function getNotificationProviderStatus(): ProviderStatusReport {
  const vapidPublic = getRuntimeEnvVar('NEXT_PUBLIC_VAPID_PUBLIC_KEY') || null;
  const vapidPrivate = getRuntimeEnvVar('VAPID_PRIVATE_KEY') || null;
  const vapidSubject = getRuntimeEnvVar('VAPID_SUBJECT') || 'mailto:info@venturestravel.com';

  return {
    webPushConfigured: Boolean(vapidPublic && vapidPrivate && vapidSubject),
    vapidPublicKey: vapidPublic,
    fcmConfigured: Boolean(
      getRuntimeEnvVar('FIREBASE_PROJECT_ID') &&
        getRuntimeEnvVar('FIREBASE_CLIENT_EMAIL') &&
        getRuntimeEnvVar('FIREBASE_PRIVATE_KEY')
    ),
    oneSignalConfigured: Boolean(
      getRuntimeEnvVar('ONESIGNAL_APP_ID') && getRuntimeEnvVar('ONESIGNAL_REST_API_KEY')
    ),
    emailConfigured: Boolean(getRuntimeEnvVar('RESEND_API_KEY')),
    whatsappConfigured: Boolean(
      getRuntimeEnvVar('WHATSAPP_CLOUD_API_TOKEN') && getRuntimeEnvVar('WHATSAPP_PHONE_NUMBER_ID')
    ),
  };
}

async function getFcmAccessToken(): Promise<string | null> {
  const clientEmail = getRuntimeEnvVar('FIREBASE_CLIENT_EMAIL');
  const privateKey = getRuntimeEnvVar('FIREBASE_PRIVATE_KEY')?.replace(/\\n/g, '\n').trim();
  if (!clientEmail || !privateKey) return null;

  const now = Math.floor(Date.now() / 1000);
  const header = Buffer.from(JSON.stringify({ alg: 'RS256', typ: 'JWT' })).toString('base64url');
  const claim = Buffer.from(
    JSON.stringify({
      iss: clientEmail,
      scope: 'https://www.googleapis.com/auth/firebase.messaging',
      aud: 'https://oauth2.googleapis.com/token',
      iat: now,
      exp: now + 3600,
    })
  ).toString('base64url');

  const sign = crypto.createSign('RSA-SHA256');
  sign.update(`${header}.${claim}`);
  const signature = sign.sign(privateKey, 'base64url');

  const res = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer',
      assertion: `${header}.${claim}.${signature}`,
    }),
  });
  if (!res.ok) return null;
  const json = (await res.json()) as { access_token?: string };
  return json.access_token ?? null;
}

export async function dispatchAdminNotification(
  input: NotificationDispatchInput
): Promise<{
  notificationIds: string[];
  sentCount: number;
  failedCount: number;
  unconfiguredCount: number;
}> {
  const providers = getNotificationProviderStatus();
  const webpush = providers.webPushConfigured ? await getWebPush() : null;

  if (providers.webPushConfigured && webpush) {
    webpush.setVapidDetails(
      getRuntimeEnvVar('VAPID_SUBJECT') || 'mailto:info@venturestravel.com',
      getRuntimeEnvVar('NEXT_PUBLIC_VAPID_PUBLIC_KEY')!,
      getRuntimeEnvVar('VAPID_PRIVATE_KEY')!
    );
  }

  // Fetch all active staff who should receive notifications
  const staffRes = await dbQuery<{
    id: string;
    email: string;
    push_enabled: boolean;
    email_enabled: boolean;
    whatsapp_enabled: boolean;
    notify_new_booking: boolean;
    notify_booking_status: boolean;
    notify_payment: boolean;
    notify_overdue_return: boolean;
    notify_maintenance: boolean;
    notify_availability: boolean;
  }>(
    `SELECT p.id, p.email,
            COALESCE(np.push_enabled, true) AS push_enabled,
            COALESCE(np.email_enabled, true) AS email_enabled,
            COALESCE(np.whatsapp_enabled, false) AS whatsapp_enabled,
            COALESCE(np.notify_new_booking, true) AS notify_new_booking,
            COALESCE(np.notify_booking_status, true) AS notify_booking_status,
            COALESCE(np.notify_payment, true) AS notify_payment,
            COALESCE(np.notify_overdue_return, true) AS notify_overdue_return,
            COALESCE(np.notify_maintenance, true) AS notify_maintenance,
            COALESCE(np.notify_availability, true) AS notify_availability
     FROM profiles p
     LEFT JOIN notification_preferences np ON np.profile_id = p.id
     WHERE p.is_active = true`
  );

  const notificationIds: string[] = [];
  let totalSent = 0;
  let totalFailed = 0;
  let totalUnconfigured = 0;

  for (const staff of staffRes.rows) {
    const shouldNotify =
      (input.eventType === 'new_booking' && staff.notify_new_booking) ||
      (['booking_approved', 'booking_confirmed', 'booking_cancelled'].includes(input.eventType) &&
        staff.notify_booking_status) ||
      (['payment_received', 'payment_due'].includes(input.eventType) && staff.notify_payment) ||
      (['return_due', 'overdue_return'].includes(input.eventType) && staff.notify_overdue_return) ||
      (input.eventType === 'maintenance_reminder' && staff.notify_maintenance) ||
      (input.eventType === 'availability_changed' && staff.notify_availability);

    if (!shouldNotify) continue;

    const notifRes = await dbQuery<{ id: string }>(
      `INSERT INTO notifications (
        event_type, title, body, deep_link, booking_id, vehicle_id, recipient_profile_id, delivery_status
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, 'pending')
      RETURNING id`,
      [
        input.eventType,
        input.title,
        input.body,
        input.deepLink,
        input.bookingId || null,
        input.vehicleId || null,
        staff.id,
      ]
    );
    const notificationId = notifRes.rows[0].id;
    notificationIds.push(notificationId);

    let staffSent = 0;
    let staffFailed = 0;
    let staffSkipped = 0;

    // 1. Registered Admin Push Devices
    if (staff.push_enabled) {
      const devicesRes = await dbQuery<{
        id: string;
        channel: 'web_push' | 'fcm' | 'onesignal';
        endpoint: string;
        subscription_json: PushSubscription | null;
        fcm_token: string | null;
      }>(
        `SELECT id, channel, endpoint, subscription_json, fcm_token
         FROM notification_devices
         WHERE profile_id = $1 AND is_active = true`,
        [staff.id]
      );

      for (const device of devicesRes.rows) {
        if (device.channel === 'web_push') {
          if (!providers.webPushConfigured || !device.subscription_json) {
            staffSkipped++;
            await dbQuery(
              `INSERT INTO notification_deliveries (notification_id, device_id, provider, status, error_message)
               VALUES ($1, $2, 'web_push', 'skipped_unconfigured', 'VAPID keys not configured in environment.')`,
              [notificationId, device.id]
            );
            continue;
          }

          try {
            if (device.endpoint !== device.subscription_json.endpoint || !isSupportedPushEndpoint(device.endpoint)) {
              throw new Error('Unsupported browser push subscription.');
            }
            const payload = JSON.stringify({
              title: input.title,
              body: input.body,
              url: input.deepLink,
              tag: `${input.eventType}-${input.bookingId || notificationId}`,
              icon: '/icons/icon-192.png',
              badge: '/icons/favicon-32.png',
            });
            const pushResult = webpush
              ? await webpush.sendNotification(device.subscription_json, payload, {
                  TTL: 3600,
                  urgency: 'high',
                })
              : await sendWebPushEdge(device.subscription_json, payload, {
                  subject: getRuntimeEnvVar('VAPID_SUBJECT') || 'mailto:info@venturestravel.com',
                  publicKey: getRuntimeEnvVar('NEXT_PUBLIC_VAPID_PUBLIC_KEY')!,
                  privateKey: getRuntimeEnvVar('VAPID_PRIVATE_KEY')!,
                });
            staffSent++;
            await dbQuery(
              `UPDATE notification_devices SET last_success_at = now(), last_error = NULL, failure_count = 0 WHERE id = $1`,
              [device.id]
            );
            await dbQuery(
              `INSERT INTO notification_deliveries (notification_id, device_id, provider, status, provider_message_id)
               VALUES ($1, $2, 'web_push', 'sent', $3)`,
              [notificationId, device.id, String(pushResult.statusCode)]
            );
          } catch (err: unknown) {
            const statusCode = (err as { statusCode?: number }).statusCode;
            const errMsg = err instanceof Error ? err.message : 'Web Push failed';
            const isExpired = statusCode === 404 || statusCode === 410;
            staffFailed++;
            await dbQuery(
              `UPDATE notification_devices
               SET is_active = CASE WHEN $2 THEN false ELSE is_active END,
                   last_error = $3,
                   failure_count = failure_count + 1
               WHERE id = $1`,
              [device.id, isExpired, errMsg]
            );
            await dbQuery(
              `INSERT INTO notification_deliveries (notification_id, device_id, provider, status, error_message)
               VALUES ($1, $2, 'web_push', $3, $4)`,
              [notificationId, device.id, isExpired ? 'expired' : 'failed', errMsg]
            );
          }
        } else if (device.channel === 'fcm' && device.fcm_token) {
          if (!providers.fcmConfigured) {
            staffSkipped++;
            await dbQuery(
              `INSERT INTO notification_deliveries (notification_id, device_id, provider, status, error_message)
               VALUES ($1, $2, 'fcm', 'skipped_unconfigured', 'Firebase service account env vars not configured.')`,
              [notificationId, device.id]
            );
            continue;
          }
          try {
            const accessToken = await getFcmAccessToken();
            if (!accessToken) throw new Error('Failed to mint FCM OAuth token.');
            const fcmRes = await fetch(
              `https://fcm.googleapis.com/v1/projects/${getRuntimeEnvVar('FIREBASE_PROJECT_ID')}/messages:send`,
              {
                method: 'POST',
                headers: {
                  Authorization: `Bearer ${accessToken}`,
                  'Content-Type': 'application/json',
                },
                body: JSON.stringify({
                  message: {
                    token: device.fcm_token,
                    notification: { title: input.title, body: input.body },
                    data: { url: input.deepLink },
                  },
                }),
              }
            );
            if (!fcmRes.ok) {
              throw new Error(`FCM HTTP ${fcmRes.status}`);
            }
            const fcmJson = (await fcmRes.json()) as { name?: string };
            staffSent++;
            await dbQuery(
              `UPDATE notification_devices SET last_success_at = now(), last_error = NULL, failure_count = 0 WHERE id = $1`,
              [device.id]
            );
            await dbQuery(
              `INSERT INTO notification_deliveries (notification_id, device_id, provider, status, provider_message_id)
               VALUES ($1, $2, 'fcm', 'sent', $3)`,
              [notificationId, device.id, fcmJson.name || 'ok']
            );
          } catch (err) {
            staffFailed++;
            const msg = err instanceof Error ? err.message : 'FCM failed';
            await dbQuery(
              `INSERT INTO notification_deliveries (notification_id, device_id, provider, status, error_message)
               VALUES ($1, $2, 'fcm', 'failed', $3)`,
              [notificationId, device.id, msg]
            );
          }
        }
      }

      if (devicesRes.rows.length === 0) {
        staffSkipped++;
        await dbQuery(
          `INSERT INTO notification_deliveries (notification_id, provider, status, error_message)
           VALUES ($1, 'web_push', 'skipped_unconfigured', 'No active push device registered for this admin yet.')`,
          [notificationId]
        );
      }
    }

    // 2. Email Fallback (Resend) when configured
    if (staff.email_enabled && providers.emailConfigured) {
      try {
        const appUrl = getRuntimeEnvVar('NEXT_PUBLIC_APP_URL') || 'https://shrabon-motion.pages.dev';
        const emailRes = await fetch('https://api.resend.com/emails', {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${getRuntimeEnvVar('RESEND_API_KEY')}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            from: getRuntimeEnvVar('EMAIL_FROM') || 'Ventures Travel <noreply@venturestravel.com>',
            to: [staff.email],
            subject: `[Ventures Travel] ${input.title}`,
            text: `${input.body}\n\nOpen: ${appUrl}${input.deepLink}`,
          }),
        });
        if (!emailRes.ok) throw new Error(`Resend HTTP ${emailRes.status}`);
        const data = (await emailRes.json()) as { id?: string };
        staffSent++;
        await dbQuery(
          `INSERT INTO notification_deliveries (notification_id, provider, status, provider_message_id)
           VALUES ($1, 'email_resend', 'sent', $2)`,
          [notificationId, data.id || 'sent']
        );
      } catch (err) {
        staffFailed++;
        await dbQuery(
          `INSERT INTO notification_deliveries (notification_id, provider, status, error_message)
           VALUES ($1, 'email_resend', 'failed', $2)`,
          [notificationId, err instanceof Error ? err.message : 'Email failed']
        );
      }
    }

    const finalStatus =
      staffSent > 0 && staffFailed === 0
        ? 'sent'
        : staffSent > 0 && staffFailed > 0
          ? 'partial'
          : staffFailed > 0
            ? 'failed'
            : 'unconfigured';

    await dbQuery(
      `UPDATE notifications
       SET delivery_status = $2,
           delivery_summary = $3::jsonb
       WHERE id = $1`,
      [
        notificationId,
        finalStatus,
        JSON.stringify({ sent: staffSent, failed: staffFailed, skipped: staffSkipped }),
      ]
    );

    totalSent += staffSent;
    totalFailed += staffFailed;
    totalUnconfigured += staffSkipped;
  }

  return {
    notificationIds,
    sentCount: totalSent,
    failedCount: totalFailed,
    unconfiguredCount: totalUnconfigured,
  };
}
