'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { ArrowLeft, Lock, ShieldCheck } from 'lucide-react';
import { ShrabonLogo } from '@/components/navigation/ShrabonLogo';
import { CrystalButton } from '@/components/glass/CrystalButton';
import { CrystalCard } from '@/components/glass/CrystalCard';
import { CrystalField, CrystalInput } from '@/components/glass/CrystalInput';
import { MotionReveal } from '@/components/motion/SkeuoMotionPrimitives';

export default function AdminLoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (loading) return;
    setError(null);
    setLoading(true);
    try {
      const res = await fetch('/api/admin/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        setError(data.error || 'Authentication failed.');
        return;
      }
      router.push('/admin');
      router.refresh();
    } catch {
      setError('Unable to reach authentication server.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-dvh flex flex-col items-center justify-center p-4 safe-top safe-bottom">
      <div className="w-full max-w-md space-y-4">
        <MotionReveal>
          <Link
            href="/"
            className="glass-interactive crystal-sheen inline-flex items-center gap-2 min-h-[40px] px-3.5 rounded-xl text-xs font-medium transition-transform hover:-translate-y-0.5 active:scale-95"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Customer Website</span>
          </Link>
        </MotionReveal>

        <MotionReveal delay={0.06}>
          <CrystalCard elevated className="p-6 sm:p-8 space-y-6">
          <div className="space-y-2">
            <ShrabonLogo brandName="Shrabon Motion" />
            <h1 className="text-xl sm:text-2xl font-bold tracking-tight pt-2">
              Admin Operations Sign In
            </h1>
            <p className="text-xs sm:text-sm text-[var(--text-secondary)]">
              Authorized staff only. Protected by database role verification and encrypted HTTP-only sessions.
            </p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <CrystalField label="Staff Email">
              <CrystalInput
                type="email"
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="admin@shrabonmotion.com"
                required
              />
            </CrystalField>

            <CrystalField label="Password">
              <CrystalInput
                type="password"
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••••••"
                required
              />
            </CrystalField>

            {error ? (
              <div
                style={{
                  backgroundColor: 'var(--status-danger-bg)',
                  borderColor: 'var(--status-danger-border)',
                  color: 'var(--status-danger-text)',
                }}
                className="rounded-xl border p-3 text-xs"
              >
                {error}
              </div>
            ) : null}

            <CrystalButton type="submit" variant="primary" size="lg" loading={loading} className="w-full">
              <Lock className="w-4 h-4" />
              <span>Sign In to Admin Panel</span>
            </CrystalButton>
          </form>

          <div className="pt-2 border-t border-[var(--glass-border-subtle)] flex items-center gap-2 text-[11px] text-[var(--text-muted)]">
            <ShieldCheck className="w-4 h-4 shrink-0" />
            <span>Seed initial staff credentials using `npm run db:seed` with `ADMIN_BOOTSTRAP_EMAIL`.</span>
          </div>
        </CrystalCard>
        </MotionReveal>
      </div>
    </div>
  );
}
