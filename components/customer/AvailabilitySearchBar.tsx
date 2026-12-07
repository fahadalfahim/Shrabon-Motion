'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Calendar, Search } from 'lucide-react';
import { toSafeIso } from '@/lib/date/dhaka';
import { useApp } from '@/components/providers/AppProvider';
import { trackEvent } from '@/lib/analytics/gtag';
import { CrystalButton } from '@/components/glass/CrystalButton';
import { CrystalField, CrystalInput } from '@/components/glass/CrystalInput';

function defaultLocalDatetime(hoursAhead: number): string {
  const d = new Date(Date.now() + hoursAhead * 3600 * 1000);
  d.setMinutes(0, 0, 0);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:00`;
}

export function AvailabilitySearchBar() {
  const router = useRouter();
  const { messages } = useApp();
  const [pickup, setPickup] = useState(() => defaultLocalDatetime(3));
  const [ret, setRet] = useState(() => defaultLocalDatetime(27));

  const onSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const pIso = toSafeIso(pickup);
    const rIso = toSafeIso(ret);
    if (!pIso || !rIso) return;
    trackEvent('check_availability', { pickup_iso: pIso, return_iso: rIso });
    router.push(`/cars?pickup=${encodeURIComponent(pIso)}&return=${encodeURIComponent(rIso)}&onlyAvailable=true`);
  };

  return (
    <form
      onSubmit={onSubmit}
      className="glass-surface-elevated crystal-sheen rounded-[24px] p-4 sm:p-6 space-y-3 relative overflow-hidden"
    >
      <div className="glass-highlight-overlay" />
      <div className="relative z-10 flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.14em] text-[var(--text-secondary)]">
        <Calendar className="w-4 h-4 shrink-0" />
        <span>{messages.home.availabilityBarTitle}</span>
      </div>
      <div className="relative z-10 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-[1fr_1fr_auto] gap-3 items-end">
        <CrystalField label={messages.home.pickupLabel}>
          <CrystalInput
            type="datetime-local"
            value={pickup}
            onChange={(e) => setPickup(e.target.value)}
            required
          />
        </CrystalField>
        <CrystalField label={messages.home.returnLabel}>
          <CrystalInput
            type="datetime-local"
            value={ret}
            onChange={(e) => setRet(e.target.value)}
            required
          />
        </CrystalField>
        <CrystalButton type="submit" variant="primary" size="lg" className="w-full lg:w-auto">
          <Search className="w-4 h-4" />
          <span>{messages.home.checkBtn}</span>
        </CrystalButton>
      </div>
    </form>
  );
}
