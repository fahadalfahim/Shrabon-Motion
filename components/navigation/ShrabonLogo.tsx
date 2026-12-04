import React from 'react';

export function ShrabonLogo({
  compact = false,
  brandName = 'Shrabon Motion',
}: {
  compact?: boolean;
  brandName?: string;
}) {
  return (
    <span className="inline-flex items-center gap-2.5 select-none">
      <span className="glass-surface-elevated w-9 h-9 rounded-xl flex items-center justify-center shrink-0">
        <svg
          xmlns="http://www.w3.org/2000/svg"
          viewBox="0 0 120 120"
          fill="none"
          className="w-6 h-6"
          aria-hidden="true"
        >
          <path
            d="M60 10L104 34V86L60 110L16 86V34L60 10Z"
            stroke="currentColor"
            strokeOpacity="0.9"
            strokeWidth="3.5"
            strokeLinejoin="round"
          />
          <path
            d="M36 47L60 34L84 47L69 57H47L36 47Z"
            fill="currentColor"
            fillOpacity="0.9"
          />
          <path
            d="M36 73L51 63H73L84 73L60 86L36 73Z"
            fill="currentColor"
            fillOpacity="0.9"
          />
          <path d="M42 60H78" stroke="currentColor" strokeWidth="4" strokeLinecap="round" />
        </svg>
      </span>
      {!compact ? (
        <span className="flex flex-col leading-none">
          <span className="text-sm sm:text-base font-semibold tracking-tight text-[var(--text-primary)]">
            {brandName}
          </span>
          <span className="text-[10px] tracking-[0.18em] uppercase text-[var(--text-muted)] mt-0.5">
            Dhaka • Crystal Fleet
          </span>
        </span>
      ) : null}
    </span>
  );
}
