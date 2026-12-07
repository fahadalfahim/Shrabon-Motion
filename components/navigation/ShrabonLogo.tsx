import React from 'react';

export function ShrabonLogo({
  compact = false,
  brandName = 'Ventures Travel',
  showSubtitleOnMobile = false,
}: {
  compact?: boolean;
  brandName?: string;
  showSubtitleOnMobile?: boolean;
}) {
  return (
    <span className="inline-flex items-center gap-2 sm:gap-2.5 select-none min-w-0">
      <span className="w-8 h-8 sm:w-10 sm:h-10 rounded-xl bg-white p-0.5 border border-white/40 shadow-sm flex items-center justify-center shrink-0 overflow-hidden">
        <img
          src="/images/brand-logo.png"
          alt={brandName}
          decoding="async"
          className="w-full h-full object-contain"
        />
      </span>
      {!compact ? (
        <span className="flex flex-col leading-none min-w-0">
          <span className="text-[13px] sm:text-base font-semibold tracking-tight text-current whitespace-nowrap truncate">
            {brandName}
          </span>
          <span
            className={`${showSubtitleOnMobile ? 'block' : 'hidden sm:block'} text-[10px] tracking-[0.12em] uppercase opacity-70 mt-0.5 whitespace-nowrap`}
          >
            Your Journey. Your Freedom.
          </span>
        </span>
      ) : null}
    </span>
  );
}
