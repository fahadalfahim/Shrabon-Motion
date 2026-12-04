'use client';

import React from 'react';
import { Loader2 } from 'lucide-react';

export type CrystalButtonVariant =
  | 'primary'
  | 'secondary'
  | 'outline'
  | 'ghost'
  | 'destructive';

export interface CrystalButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: CrystalButtonVariant;
  loading?: boolean;
  size?: 'sm' | 'md' | 'lg' | 'icon';
}

export function CrystalButton({
  variant = 'secondary',
  loading = false,
  size = 'md',
  disabled,
  className = '',
  children,
  ...props
}: CrystalButtonProps) {
  const sizeCls =
    size === 'sm'
      ? 'min-h-[40px] px-3.5 text-xs'
      : size === 'lg'
        ? 'min-h-[48px] px-6 text-sm sm:text-base'
        : size === 'icon'
          ? 'min-h-[44px] min-w-[44px] p-2.5'
          : 'min-h-[44px] px-4.5 text-sm';

  const variantStyle: React.CSSProperties =
    variant === 'primary'
      ? {
          backgroundColor: 'var(--cta-primary-bg)',
          color: 'var(--cta-primary-text)',
          borderColor: 'var(--cta-primary-border)',
          boxShadow: 'var(--glass-shadow-sm)',
          backdropFilter: 'none',
          WebkitBackdropFilter: 'none',
        }
      : variant === 'destructive'
        ? {
            backgroundColor: 'var(--status-danger-bg)',
            color: 'var(--status-danger-text)',
            borderColor: 'var(--status-danger-border)',
            backdropFilter: 'none',
            WebkitBackdropFilter: 'none',
          }
        : variant === 'ghost'
          ? {
              backgroundColor: 'transparent',
              color: 'var(--text-primary)',
              borderColor: 'transparent',
              backdropFilter: 'none',
              WebkitBackdropFilter: 'none',
            }
          : variant === 'outline'
            ? {
                backgroundColor: 'transparent',
                color: 'var(--text-primary)',
                borderColor: 'var(--glass-border-strong)',
                backdropFilter: 'none',
                WebkitBackdropFilter: 'none',
              }
            : {
                backdropFilter: 'none',
                WebkitBackdropFilter: 'none',
              };

  const baseCls =
    variant === 'secondary'
      ? 'glass-interactive'
      : 'transition-transform duration-150 active:scale-[0.985] hover:opacity-95';

  return (
    <button
      disabled={disabled || loading}
      style={variantStyle}
      className={`${baseCls} ${sizeCls} inline-flex items-center justify-center gap-2 rounded-xl border font-medium tracking-tight cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--focus-ring)] ${className}`}
      {...props}
    >
      {loading ? <Loader2 className="w-4 h-4 animate-spin shrink-0" /> : null}
      {children}
    </button>
  );
}
