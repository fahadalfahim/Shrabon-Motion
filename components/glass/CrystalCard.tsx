import React from 'react';

export function CrystalCard({
  children,
  className = '',
  elevated = false,
  interactive = false,
  strong = false,
  specular = true,
  ...props
}: React.HTMLAttributes<HTMLDivElement> & {
  elevated?: boolean;
  interactive?: boolean;
  strong?: boolean;
  specular?: boolean;
}) {
  const surfaceClass = strong
    ? 'glass-surface-strong'
    : elevated
      ? 'glass-surface-elevated'
      : interactive
        ? 'glass-interactive'
        : 'glass-surface';

  return (
    <div
      className={`${surfaceClass} rounded-2xl overflow-hidden min-w-0 ${className}`}
      {...props}
    >
      {specular ? <div className="glass-highlight-overlay" /> : null}
      <div className="relative z-10 min-w-0">{children}</div>
    </div>
  );
}

export type BadgeTone = 'neutral' | 'success' | 'warning' | 'danger' | 'info';

const TONE_STYLE: Record<BadgeTone, React.CSSProperties> = {
  neutral: {
    color: 'var(--text-primary)',
    borderColor: 'var(--glass-border)',
    backgroundColor: 'var(--glass-bg)',
  },
  success: {
    color: 'var(--status-success-text)',
    borderColor: 'var(--status-success-border)',
    backgroundColor: 'var(--status-success-bg)',
  },
  warning: {
    color: 'var(--status-warning-text)',
    borderColor: 'var(--status-warning-border)',
    backgroundColor: 'var(--status-warning-bg)',
  },
  danger: {
    color: 'var(--status-danger-text)',
    borderColor: 'var(--status-danger-border)',
    backgroundColor: 'var(--status-danger-bg)',
  },
  info: {
    color: 'var(--status-info-text)',
    borderColor: 'var(--status-info-border)',
    backgroundColor: 'var(--status-info-bg)',
  },
};

export function CrystalBadge({
  children,
  tone = 'neutral',
  className = '',
}: {
  children: React.ReactNode;
  tone?: BadgeTone;
  className?: string;
}) {
  return (
    <span
      style={{
        ...TONE_STYLE[tone],
        backdropFilter: 'none',
        WebkitBackdropFilter: 'none',
      }}
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium tracking-wide max-w-full leading-snug ${className}`}
    >
      {children}
    </span>
  );
}

export function CrystalModal({
  open,
  onClose,
  title,
  children,
  maxWidthClass = 'max-w-lg',
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  children: React.ReactNode;
  maxWidthClass?: string;
}) {
  if (!open) return null;
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={title}
      className="fixed inset-0 z-[80] flex items-end sm:items-center justify-center p-3 sm:p-6 bg-black/55 safe-bottom safe-top"
      onClick={onClose}
    >
      <div
        className={`glass-modal w-full ${maxWidthClass} rounded-3xl p-5 sm:p-6 max-h-[90dvh] overflow-y-auto`}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="glass-highlight-overlay" />
        <div className="relative z-10 flex items-center justify-between gap-4 pb-4 border-b border-[var(--glass-border-subtle)]">
          <h2 className="text-base sm:text-lg font-semibold tracking-tight">{title}</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="glass-interactive min-h-[44px] min-w-[44px] rounded-xl flex items-center justify-center text-sm font-medium"
          >
            ✕
          </button>
        </div>
        <div className="relative z-10 pt-4">{children}</div>
      </div>
    </div>
  );
}
