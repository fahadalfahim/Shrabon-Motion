'use client';

import React from 'react';
import { Banknote, Building2, CreditCard } from 'lucide-react';
import type { PaymentMethod } from '@/types';

/** Official bKash Brand Icon Badge (using user-provided official emblem) */
export function BkashLogo({
  className = '',
  iconOnly = false,
}: {
  className?: string;
  iconOnly?: boolean;
}) {
  if (iconOnly) {
    return (
      <span
        className={`inline-flex items-center justify-center w-10 h-10 rounded-xl overflow-hidden bg-[#E2136E] border border-white/25 shadow-sm shrink-0 ${className}`}
      >
        <img
          src="/images/payments/bkash-icon.png"
          alt="bKash"
          loading="lazy"
          decoding="async"
          className="w-full h-full object-cover"
        />
      </span>
    );
  }
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-xl bg-white px-2 py-1 border border-black/15 shadow-sm h-7 shrink-0 ${className}`}
    >
      <img
        src="/images/payments/bkash-icon.png"
        alt="bKash"
        loading="lazy"
        decoding="async"
        className="w-5 h-5 rounded-md object-cover shrink-0"
      />
      <span className="text-[12px] font-extrabold tracking-tight text-[#E2136E] leading-none">
        bKash
      </span>
    </span>
  );
}

/** Official Nagad Brand Icon Badge (using user-provided official emblem) */
export function NagadLogo({
  className = '',
  iconOnly = false,
}: {
  className?: string;
  iconOnly?: boolean;
}) {
  if (iconOnly) {
    return (
      <span
        className={`inline-flex items-center justify-center w-10 h-10 rounded-xl overflow-hidden bg-white p-0.5 border border-black/15 shadow-sm shrink-0 ${className}`}
      >
        <img
          src="/images/payments/nagad-icon.png"
          alt="Nagad"
          loading="lazy"
          decoding="async"
          className="w-full h-full object-contain"
        />
      </span>
    );
  }
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-xl bg-white px-2 py-1 border border-black/15 shadow-sm h-7 shrink-0 ${className}`}
    >
      <img
        src="/images/payments/nagad-icon.png"
        alt="Nagad"
        loading="lazy"
        decoding="async"
        className="w-5 h-5 object-contain shrink-0"
      />
      <span className="text-[12px] font-extrabold tracking-tight text-[#ED1C24] leading-none">
        Nagad
      </span>
    </span>
  );
}

/** Official DBBL Rocket Brand Icon Badge (using user-provided official emblem) */
export function RocketLogo({
  className = '',
  iconOnly = false,
}: {
  className?: string;
  iconOnly?: boolean;
}) {
  if (iconOnly) {
    return (
      <span
        className={`inline-flex items-center justify-center w-10 h-10 rounded-xl overflow-hidden bg-black p-0.5 border border-[#8C3494]/80 shadow-sm shrink-0 ${className}`}
      >
        <img
          src="/images/payments/rocket-icon.png"
          alt="DBBL Rocket"
          loading="lazy"
          decoding="async"
          className="w-full h-full object-contain"
        />
      </span>
    );
  }
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-xl bg-[#09070d] px-2 py-1 border border-[#8C3494]/75 shadow-sm h-7 shrink-0 ${className}`}
    >
      <img
        src="/images/payments/rocket-icon.png"
        alt="DBBL Rocket"
        loading="lazy"
        decoding="async"
        className="w-5 h-5 object-contain shrink-0"
      />
      <span className="text-[12px] font-extrabold tracking-tight text-[#e39df0] leading-none">
        Rocket
      </span>
    </span>
  );
}

export function PaymentMethodBrandBadge({ method }: { method: PaymentMethod | string }) {
  if (method === 'bkash') return <BkashLogo />;
  if (method === 'nagad') return <NagadLogo />;
  if (method === 'rocket') return <RocketLogo />;
  if (method === 'cash') {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-500/15 border border-emerald-400/35 px-2.5 py-1 text-xs font-semibold text-emerald-300 h-7">
        <Banknote className="w-3.5 h-3.5" />
        <span>Cash</span>
      </span>
    );
  }
  if (method === 'bank_transfer') {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-xl bg-sky-500/15 border border-sky-400/35 px-2.5 py-1 text-xs font-semibold text-sky-300 h-7">
        <Building2 className="w-3.5 h-3.5" />
        <span>Bank</span>
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 rounded-xl glass-surface px-2.5 py-1 text-xs font-semibold h-7">
      <CreditCard className="w-3.5 h-3.5" />
      <span className="uppercase">{method}</span>
    </span>
  );
}

export const MFS_PROVIDER_INFO: Record<
  'bkash' | 'nagad' | 'rocket',
  {
    label: string;
    labelBn: string;
    ussd: string;
    accountNo: string;
    accountType: string;
    accentBorder: string;
    accentGlow: string;
  }
> = {
  bkash: {
    label: 'bKash Payment / Send Money',
    labelBn: 'বিকাশ পেমেন্ট / সেন্ড মানি',
    ussd: '*247#',
    accountNo: '01760-366666',
    accountType: 'Merchant / Personal',
    accentBorder: 'rgba(226, 19, 110, 0.58)',
    accentGlow: 'rgba(226, 19, 110, 0.20)',
  },
  nagad: {
    label: 'Nagad Payment / Send Money',
    labelBn: 'নগদ পেমেন্ট / সেন্ড মানি',
    ussd: '*167#',
    accountNo: '01760-366666',
    accountType: 'Merchant / Personal',
    accentBorder: 'rgba(237, 28, 36, 0.58)',
    accentGlow: 'rgba(247, 148, 29, 0.20)',
  },
  rocket: {
    label: 'DBBL Rocket Send Money',
    labelBn: 'রকেট (DBBL) সেন্ড মানি',
    ussd: '*322#',
    accountNo: '01760-366666',
    accountType: 'DBBL Rocket',
    accentBorder: 'rgba(140, 52, 148, 0.65)',
    accentGlow: 'rgba(140, 52, 148, 0.24)',
  },
};
