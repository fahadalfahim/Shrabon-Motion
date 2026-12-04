'use client';

import React from 'react';
import { Banknote, Building2, CreditCard } from 'lucide-react';
import type { PaymentMethod } from '@/types';

/** Official bKash Magenta-Pink Origami Bird SVG Logo */
export function BkashLogo({ className = 'h-7 w-auto' }: { className?: string }) {
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-lg bg-white px-2 py-1 border border-black/10 shadow-sm ${className}`}>
      <svg viewBox="0 0 64 64" className="w-5 h-5 shrink-0" aria-hidden="true">
        <defs>
          <linearGradient id="bkashGradA" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#E2136E" />
            <stop offset="100%" stopColor="#C8105C" />
          </linearGradient>
        </defs>
        <path d="M12 10 L36 28 L25 38 Z" fill="#D11062" />
        <path d="M36 28 L55 15 L40 44 Z" fill="url(#bkashGradA)" />
        <path d="M25 38 L40 44 L31 54 Z" fill="#A60B4C" />
        <path d="M36 28 L49 34 L40 44 Z" fill="#FF3D8E" />
        <path d="M16 32 L25 38 L10 47 Z" fill="#E2136E" />
      </svg>
      <span className="text-[12px] font-extrabold tracking-tight text-[#E2136E] leading-none">
        bKash
      </span>
    </span>
  );
}

/** Official Nagad Flame-Shield Crimson/Amber SVG Logo */
export function NagadLogo({ className = 'h-7 w-auto' }: { className?: string }) {
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-lg bg-white px-2 py-1 border border-black/10 shadow-sm ${className}`}>
      <svg viewBox="0 0 64 64" className="w-5 h-5 shrink-0" aria-hidden="true">
        <defs>
          <linearGradient id="nagadGrad" x1="0" y1="1" x2="1" y2="0">
            <stop offset="0%" stopColor="#ED1C24" />
            <stop offset="100%" stopColor="#F7941D" />
          </linearGradient>
        </defs>
        <circle cx="32" cy="34" r="22" fill="url(#nagadGrad)" />
        <path
          d="M32 10 C38 19 42 25 40 34 C45 29 47 22 46 18 C52 24 54 33 50 42 C46 51 37 56 27 54 C19 52 14 45 14 36 C14 26 21 19 32 10 Z"
          fill="#FFFFFF"
          opacity="0.22"
        />
        <path
          d="M33 17 C38 23 39 30 34 37 C38 35 41 31 42 27 C45 33 43 43 35 47 C27 50 20 44 21 35 C22 27 28 23 33 17 Z"
          fill="#FFFFFF"
        />
        <circle cx="32" cy="36" r="5.5" fill="#ED1C24" />
      </svg>
      <span className="text-[12px] font-extrabold tracking-tight text-[#ED1C24] leading-none">
        Nagad
      </span>
    </span>
  );
}

/** Official Dutch-Bangla Rocket Purple SVG Logo */
export function RocketLogo({ className = 'h-7 w-auto' }: { className?: string }) {
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-lg bg-[#8C3494] px-2 py-1 border border-white/20 shadow-sm ${className}`}>
      <svg viewBox="0 0 64 64" className="w-5 h-5 shrink-0" aria-hidden="true">
        <circle cx="32" cy="32" r="28" fill="#6D1E75" />
        <path
          d="M47 16 C37 17 27 23 22 33 L15 36 L20 41 L23 44 L28 49 L31 42 C41 37 47 27 47 16 Z"
          fill="#FFFFFF"
        />
        <circle cx="36" cy="27" r="4" fill="#8C3494" />
        <path d="M18 46 L11 53 L22 50 Z" fill="#F4C4F9" />
      </svg>
      <span className="text-[12px] font-extrabold tracking-tight text-white leading-none">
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
      <span className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-500/15 border border-emerald-400/35 px-2.5 py-1 text-xs font-semibold text-emerald-300">
        <Banknote className="w-3.5 h-3.5" />
        <span>Cash</span>
      </span>
    );
  }
  if (method === 'bank_transfer') {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-lg bg-sky-500/15 border border-sky-400/35 px-2.5 py-1 text-xs font-semibold text-sky-300">
        <Building2 className="w-3.5 h-3.5" />
        <span>Bank</span>
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 rounded-lg glass-surface px-2.5 py-1 text-xs font-semibold">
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
    accountNo: '01700-000000',
    accountType: 'Merchant / Personal',
    accentBorder: 'rgba(226, 19, 110, 0.58)',
    accentGlow: 'rgba(226, 19, 110, 0.20)',
  },
  nagad: {
    label: 'Nagad Payment / Send Money',
    labelBn: 'নগদ পেমেন্ট / সেন্ড মানি',
    ussd: '*167#',
    accountNo: '01700-000000',
    accountType: 'Merchant / Personal',
    accentBorder: 'rgba(237, 28, 36, 0.58)',
    accentGlow: 'rgba(247, 148, 29, 0.20)',
  },
  rocket: {
    label: 'DBBL Rocket Send Money',
    labelBn: 'রকেট (DBBL) সেন্ড মানি',
    ussd: '*322#',
    accountNo: '01700-000000-7',
    accountType: 'DBBL Rocket',
    accentBorder: 'rgba(140, 52, 148, 0.65)',
    accentGlow: 'rgba(140, 52, 148, 0.24)',
  },
};
