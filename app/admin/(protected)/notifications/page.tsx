'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { Bell, CheckCheck, Send, Smartphone, Trash2 } from 'lucide-react';
import { useApp } from '@/components/providers/AppProvider';
import { CrystalButton } from '@/components/glass/CrystalButton';
import { CrystalBadge, CrystalCard } from '@/components/glass/CrystalCard';

function urlBase64ToUint8Array(base64String: string) {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
  const rawData = window.atob(base64);
  const outputArray = new Uint8Array(rawData.length);
  for (let i = 0; i < rawData.length; ++i) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

interface NotificationState {
  notifications: Array<{
    id: string;
    event_type: string;
    title: string;
    body: string;
    deep_link: string;
    is_read: boolean;
    delivery_status: string;
    created_at: string;
  }>;
  deliveries: Array<{
    id: string;
    title: string;
    provider: string;
    status: string;
    error_message: string | null;
    created_at: string;
  }>;
  devices: Array<{
    id: string;
    channel: string;
    device_label: string;
    platform: string;
    is_active: boolean;
    last_success_at: string | null;
    last_error: string | null;
  }>;
  providers: {
    webPushConfigured: boolean;
    vapidPublicKey: string | null;
    fcmConfigured: boolean;
    oneSignalConfigured: boolean;
    emailConfigured: boolean;
    whatsappConfigured: boolean;
  };
}

export default function AdminNotificationsPage() {
  const { toast, isIosSafari, isStandalone } = useApp();
  const [data, setData] = useState<NotificationState | null>(null);
  const [registering, setRegistering] = useState(false);

  const loadData = useCallback(async () => {
    const res = await fetch('/api/admin/notifications');
    if (res.ok) {
      setData((await res.json()) as NotificationState);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleEnableDevicePush = async () => {
    if (!data?.providers.vapidPublicKey) {
      toast({
        title: 'VAPID Not Configured',
        description: 'Set NEXT_PUBLIC_VAPID_PUBLIC_KEY and VAPID_PRIVATE_KEY on the server.',
        variant: 'error',
      });
      return;
    }
    if (!('Notification' in window) || !('serviceWorker' in navigator)) {
      toast({
        title: 'Push Unsupported',
        description: 'On iPhone, add Ventures Travel to your Home Screen via Safari first.',
        variant: 'error',
      });
      return;
    }

    setRegistering(true);
    try {
      const perm = await Notification.requestPermission();
      if (perm !== 'granted') {
        toast({ title: 'Notification Permission Denied', variant: 'error' });
        return;
      }
      const reg = await navigator.serviceWorker.ready;
      const sub = await reg.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: urlBase64ToUint8Array(data.providers.vapidPublicKey),
      });
      const subJson = sub.toJSON();
      const res = await fetch('/api/admin/notifications/devices', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          channel: 'web_push',
          deviceLabel: navigator.userAgent.slice(0, 60),
          platform: /iPhone|iPad|Android/i.test(navigator.userAgent) ? 'mobile-pwa' : 'desktop',
          endpoint: sub.endpoint,
          subscriptionJson: subJson,
        }),
      });
      if (!res.ok) {
        toast({ title: 'Failed to Register Device', variant: 'error' });
        return;
      }
      toast({ title: 'Push Notifications Enabled on This Device', variant: 'success' });
      await loadData();
    } catch (err) {
      toast({
        title: 'Subscription Error',
        description: err instanceof Error ? err.message : 'Unable to subscribe push device.',
        variant: 'error',
      });
    } finally {
      setRegistering(false);
    }
  };

  const handleSendTest = async () => {
    const res = await fetch('/api/admin/notifications', { method: 'POST' });
    const json = (await res.json()) as { sentCount?: number; unconfiguredCount?: number };
    toast({
      title: 'Push Verification Dispatched',
      description: `Sent: ${json.sentCount ?? 0} • Unconfigured/Skipped: ${json.unconfiguredCount ?? 0}`,
      variant: (json.sentCount ?? 0) > 0 ? 'success' : 'default',
    });
    await loadData();
  };

  const handleMarkAllRead = async () => {
    await fetch('/api/admin/notifications', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ markAll: true }),
    });
    await loadData();
  };

  const handleRemoveDevice = async (id: string) => {
    await fetch(`/api/admin/notifications/devices?id=${id}`, { method: 'DELETE' });
    await loadData();
  };

  return (
    <div className="space-y-6 pb-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Real-Time Push Notifications</h1>
          <p className="text-xs sm:text-sm text-[var(--text-secondary)]">
            Register Admin Android &amp; iPhone devices to receive instant alerts when rental requests arrive.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <CrystalButton variant="primary" loading={registering} onClick={handleEnableDevicePush}>
            <Smartphone className="w-4 h-4" />
            <span>Enable Push on This Device</span>
          </CrystalButton>
          <CrystalButton variant="secondary" onClick={handleSendTest}>
            <Send className="w-4 h-4" />
            <span>Send Test Alert</span>
          </CrystalButton>
        </div>
      </div>

      {isIosSafari && !isStandalone ? (
        <CrystalCard className="p-4 border-[var(--status-warning-border)] text-xs sm:text-sm">
          <strong>iPhone Notice:</strong> On iOS Safari, Web Push requires installing Ventures Travel to your Home Screen first (Share → Add to Home Screen), then tapping Enable Push inside the installed app.
        </CrystalCard>
      ) : null}

      {/* Provider Status Diagnostic */}
      <CrystalCard elevated className="p-5 space-y-3">
        <h2 className="text-base font-semibold">Server Notification Providers</h2>
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5 text-xs">
          {[
            { name: 'Web Push (VAPID)', ok: data?.providers.webPushConfigured },
            { name: 'Firebase FCM', ok: data?.providers.fcmConfigured },
            { name: 'OneSignal', ok: data?.providers.oneSignalConfigured },
            { name: 'Email (Resend)', ok: data?.providers.emailConfigured },
            { name: 'WhatsApp API', ok: data?.providers.whatsappConfigured },
          ].map((p) => (
            <div key={p.name} className="glass-surface rounded-xl p-3 space-y-1">
              <div className="font-semibold">{p.name}</div>
              <CrystalBadge tone={p.ok ? 'success' : 'warning'}>
                {p.ok ? 'Configured' : 'Not Configured'}
              </CrystalBadge>
            </div>
          ))}
        </div>
      </CrystalCard>

      {/* Registered Devices */}
      <CrystalCard className="p-5 space-y-3">
        <h2 className="text-base font-semibold">Registered Admin Devices ({data?.devices.length ?? 0})</h2>
        {!data?.devices.length ? (
          <p className="text-xs text-[var(--text-muted)]">No devices registered yet.</p>
        ) : (
          <div className="space-y-2">
            {data.devices.map((d) => (
              <div key={d.id} className="glass-surface rounded-xl p-3 flex items-center justify-between gap-3 text-xs">
                <div className="min-w-0">
                  <div className="font-semibold truncate">
                    {d.device_label} ({d.platform})
                  </div>
                  <div className="text-[var(--text-muted)]">
                    Channel: {d.channel} • {d.is_active ? 'Active' : 'Inactive'}
                    {d.last_error ? ` • Error: ${d.last_error}` : ''}
                  </div>
                </div>
                <CrystalButton size="icon" variant="outline" onClick={() => handleRemoveDevice(d.id)}>
                  <Trash2 className="w-4 h-4" />
                </CrystalButton>
              </div>
            ))}
          </div>
        )}
      </CrystalCard>

      {/* Notification History + Delivery Logs */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <CrystalCard className="p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold flex items-center gap-2">
              <Bell className="w-4 h-4" />
              <span>Notification Inbox</span>
            </h2>
            <CrystalButton size="sm" variant="outline" onClick={handleMarkAllRead}>
              <CheckCheck className="w-3.5 h-3.5" />
              <span>Mark All Read</span>
            </CrystalButton>
          </div>
          <div className="space-y-2 max-h-96 overflow-y-auto">
            {(data?.notifications || []).map((n) => (
              <div key={n.id} className="glass-surface rounded-xl p-3 text-xs space-y-1">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold">{n.title}</span>
                  <CrystalBadge tone={n.delivery_status === 'sent' ? 'success' : 'warning'}>
                    {n.delivery_status}
                  </CrystalBadge>
                </div>
                <p className="text-[var(--text-secondary)]">{n.body}</p>
                <div className="text-[11px] text-[var(--text-muted)]">
                  {new Date(n.created_at).toLocaleString()}
                </div>
              </div>
            ))}
          </div>
        </CrystalCard>

        <CrystalCard className="p-5 space-y-3">
          <h2 className="text-base font-semibold">Provider Delivery Ledger</h2>
          <div className="space-y-2 max-h-96 overflow-y-auto">
            {(data?.deliveries || []).map((dl) => (
              <div key={dl.id} className="glass-surface rounded-xl p-3 text-xs space-y-1">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold truncate">{dl.provider.toUpperCase()}</span>
                  <CrystalBadge tone={dl.status === 'sent' ? 'success' : 'warning'}>
                    {dl.status}
                  </CrystalBadge>
                </div>
                <div className="text-[var(--text-secondary)] truncate">{dl.title}</div>
                {dl.error_message ? (
                  <div className="text-[var(--status-danger-text)]">{dl.error_message}</div>
                ) : null}
              </div>
            ))}
          </div>
        </CrystalCard>
      </div>
    </div>
  );
}
