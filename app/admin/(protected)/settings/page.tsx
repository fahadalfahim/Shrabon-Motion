'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { Save } from 'lucide-react';
import { useApp } from '@/components/providers/AppProvider';
import { CrystalButton } from '@/components/glass/CrystalButton';
import { CrystalCard } from '@/components/glass/CrystalCard';
import { CrystalField, CrystalInput } from '@/components/glass/CrystalInput';

export default function AdminSettingsPage() {
  const { toast } = useApp();
  const [turnaroundBufferMinutes, setTurnaroundBufferMinutes] = useState(60);
  const [pendingBlocksDates, setPendingBlocksDates] = useState(true);
  const [holdDurationMinutes, setHoldDurationMinutes] = useState(30);
  const [allowHoldExtension, setAllowHoldExtension] = useState(true);
  const [maxHoldExtensions, setMaxHoldExtensions] = useState(2);

  const [requireEmail, setRequireEmail] = useState(false);
  const [requireDrivingLicense, setRequireDrivingLicense] = useState(false);
  const [enableCouponField, setEnableCouponField] = useState(true);
  const [enableDeliveryChoice, setEnableDeliveryChoice] = useState(true);
  const [enableSelfDriveOption, setEnableSelfDriveOption] = useState(true);
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    const res = await fetch('/api/admin/cms');
    if (res.ok) {
      const json = (await res.json()) as {
        content: Record<string, { content_en: Record<string, unknown> }>;
      };
      const avail = json.content.availability_settings?.content_en;
      if (avail) {
        setTurnaroundBufferMinutes(Number(avail.turnaroundBufferMinutes ?? 60));
        setPendingBlocksDates(Boolean(avail.pendingBlocksDates ?? true));
        setHoldDurationMinutes(Number(avail.holdDurationMinutes ?? 30));
        setAllowHoldExtension(Boolean(avail.allowHoldExtension ?? true));
        setMaxHoldExtensions(Number(avail.maxHoldExtensions ?? 2));
      }
      const b = json.content.booking_settings?.content_en;
      if (b) {
        setRequireEmail(Boolean(b.requireEmail ?? false));
        setRequireDrivingLicense(Boolean(b.requireDrivingLicense ?? false));
        setEnableCouponField(Boolean(b.enableCouponField ?? true));
        setEnableDeliveryChoice(Boolean(b.enableDeliveryChoice ?? true));
        setEnableSelfDriveOption(Boolean(b.enableSelfDriveOption ?? true));
      }
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const saveAll = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const availObj = {
        turnaroundBufferMinutes,
        pendingBlocksDates,
        holdDurationMinutes,
        allowHoldExtension,
        maxHoldExtensions,
      };
      const bookingObj = {
        requireEmail,
        requireDrivingLicense,
        enableCouponField,
        enableDeliveryChoice,
        enableSelfDriveOption,
        defaultPickupLocations: [
          'Khilkhet Hub — Lake City Concord, Dhaka 1229',
          'Hazrat Shahjalal International Airport (DAC)',
          'Gulshan 2 Circle Delivery',
          'Banani Road 11 Delivery',
          'Dhanmondi 27 Delivery',
        ],
      };

      const [r1, r2] = await Promise.all([
        fetch('/api/admin/cms', {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ sectionKey: 'availability_settings', contentEn: availObj, contentBn: availObj }),
        }),
        fetch('/api/admin/cms', {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ sectionKey: 'booking_settings', contentEn: bookingObj, contentBn: bookingObj }),
        }),
      ]);

      if (r1.ok && r2.ok) {
        toast({ title: 'Operational Settings Updated', variant: 'success' });
      }
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6 pb-8">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">System &amp; Hold Engine Settings</h1>
        <p className="text-xs sm:text-sm text-[var(--text-secondary)]">
          Configure pending hold duration, turnaround inspection buffers, and guest form requirements.
        </p>
      </div>

      <form onSubmit={saveAll} className="space-y-5">
        <CrystalCard elevated className="p-5 sm:p-6 space-y-4">
          <h2 className="text-base font-semibold">Availability Engine &amp; Temporary Holds</h2>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <CrystalField label="Turnaround Buffer (Minutes)">
              <CrystalInput
                type="number"
                min="0"
                max="720"
                value={turnaroundBufferMinutes}
                onChange={(e) => setTurnaroundBufferMinutes(Number(e.target.value))}
              />
            </CrystalField>
            <CrystalField label="Hold Expiration (Minutes)">
              <CrystalInput
                type="number"
                min="5"
                max="1440"
                value={holdDurationMinutes}
                onChange={(e) => setHoldDurationMinutes(Number(e.target.value))}
              />
            </CrystalField>
            <CrystalField label="Max Hold Extensions">
              <CrystalInput
                type="number"
                min="0"
                max="10"
                value={maxHoldExtensions}
                onChange={(e) => setMaxHoldExtensions(Number(e.target.value))}
              />
            </CrystalField>
          </div>
          <div className="flex flex-wrap gap-6 pt-1 text-sm">
            <label className="flex items-center gap-2 cursor-pointer min-h-[44px]">
              <input
                type="checkbox"
                checked={pendingBlocksDates}
                onChange={(e) => setPendingBlocksDates(e.target.checked)}
              />
              <span>Pending Guest Requests Temporarily Hold Dates</span>
            </label>
            <label className="flex items-center gap-2 cursor-pointer min-h-[44px]">
              <input
                type="checkbox"
                checked={allowHoldExtension}
                onChange={(e) => setAllowHoldExtension(e.target.checked)}
              />
              <span>Allow Admin Hold Extensions</span>
            </label>
          </div>
        </CrystalCard>

        <CrystalCard elevated className="p-5 sm:p-6 space-y-4">
          <h2 className="text-base font-semibold">Guest Booking Form Configuration</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
            <label className="flex items-center gap-2 cursor-pointer min-h-[44px]">
              <input
                type="checkbox"
                checked={requireEmail}
                onChange={(e) => setRequireEmail(e.target.checked)}
              />
              <span>Require Guest Email Address</span>
            </label>
            <label className="flex items-center gap-2 cursor-pointer min-h-[44px]">
              <input
                type="checkbox"
                checked={requireDrivingLicense}
                onChange={(e) => setRequireDrivingLicense(e.target.checked)}
              />
              <span>Require Driving License Details</span>
            </label>
            <label className="flex items-center gap-2 cursor-pointer min-h-[44px]">
              <input
                type="checkbox"
                checked={enableCouponField}
                onChange={(e) => setEnableCouponField(e.target.checked)}
              />
              <span>Show Coupon / Promo Code Field</span>
            </label>
            <label className="flex items-center gap-2 cursor-pointer min-h-[44px]">
              <input
                type="checkbox"
                checked={enableDeliveryChoice}
                onChange={(e) => setEnableDeliveryChoice(e.target.checked)}
              />
              <span>Allow Delivery / Airport Handover Selection</span>
            </label>
            <label className="flex items-center gap-2 cursor-pointer min-h-[44px]">
              <input
                type="checkbox"
                checked={enableSelfDriveOption}
                onChange={(e) => setEnableSelfDriveOption(e.target.checked)}
              />
              <span>Show Self-Drive Option (Where Vehicle Allows)</span>
            </label>
          </div>
        </CrystalCard>

        <div className="flex justify-end">
          <CrystalButton type="submit" variant="primary" size="lg" loading={saving}>
            <Save className="w-4 h-4" />
            <span>Save All Settings</span>
          </CrystalButton>
        </div>
      </form>
    </div>
  );
}
