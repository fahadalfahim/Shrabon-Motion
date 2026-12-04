import React from 'react';

interface FieldWrapperProps {
  label: string;
  error?: string;
  hint?: string;
  children: React.ReactNode;
}

export function CrystalField({ label, error, hint, children }: FieldWrapperProps) {
  return (
    <label className="block space-y-1.5 min-w-0">
      <span className="block text-xs font-medium tracking-wide uppercase text-[var(--text-secondary)]">
        {label}
      </span>
      {children}
      {error ? (
        <span className="block text-xs text-[var(--status-danger-text)]">{error}</span>
      ) : hint ? (
        <span className="block text-xs text-[var(--text-muted)]">{hint}</span>
      ) : null}
    </label>
  );
}

export function CrystalInput({
  className = '',
  ...props
}: React.InputHTMLAttributes<HTMLInputElement>) {
  return (
    <input
      className={`glass-input w-full min-h-[44px] rounded-xl px-3.5 py-2.5 text-sm ${className}`}
      {...props}
    />
  );
}

export function CrystalSelect({
  className = '',
  children,
  ...props
}: React.SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <select
      className={`glass-input w-full min-h-[44px] rounded-xl px-3.5 py-2.5 text-sm bg-transparent ${className}`}
      {...props}
    >
      {children}
    </select>
  );
}

export function CrystalTextarea({
  className = '',
  ...props
}: React.TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return (
    <textarea
      className={`glass-input w-full min-h-[96px] rounded-xl px-3.5 py-2.5 text-sm ${className}`}
      {...props}
    />
  );
}
