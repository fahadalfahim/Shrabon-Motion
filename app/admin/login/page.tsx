'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { ArrowLeft, ChevronDown, Lock, ShieldCheck } from 'lucide-react';
import { ShrabonLogo } from '@/components/navigation/ShrabonLogo';
import { CrystalButton } from '@/components/glass/CrystalButton';
import { CrystalField, CrystalInput } from '@/components/glass/CrystalInput';
import styles from '../workspace.module.css';

function GoogleColorIcon() {
  return (
    <svg viewBox="0 0 24 24" className="w-5 h-5 shrink-0" aria-hidden="true">
      <path
        fill="#4285F4"
        d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
      />
      <path
        fill="#34A853"
        d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
      />
      <path
        fill="#FBBC05"
        d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
      />
      <path
        fill="#EA4335"
        d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
      />
    </svg>
  );
}

export default function AdminLoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPasswordLogin, setShowPasswordLogin] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const exchangeGoogleToken = useCallback(
    async (idToken: string) => {
      const res = await fetch('/api/admin/auth/google', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ idToken }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        throw new Error(data.error || 'Gmail authentication failed.');
      }
      router.push('/admin');
      router.refresh();
    },
    [router]
  );

  useEffect(() => {
    let active = true;
    const finishRedirectLogin = async () => {
      try {
        const { consumeAdminGoogleRedirect } = await import('@/lib/auth/firebase-client');
        const idToken = await consumeAdminGoogleRedirect();
        if (idToken && active) {
          setGoogleLoading(true);
          await exchangeGoogleToken(idToken);
        }
      } catch (err) {
        if (active) {
          setError(err instanceof Error ? err.message : 'Unable to complete Gmail sign-in.');
        }
      } finally {
        if (active) setGoogleLoading(false);
      }
    };
    finishRedirectLogin();
    return () => {
      active = false;
    };
  }, [exchangeGoogleToken]);

  const handleGoogleSignIn = async () => {
    if (googleLoading || loading) return;
    setError(null);
    setGoogleLoading(true);
    try {
      const { signInWithAdminGoogle } = await import('@/lib/auth/firebase-client');
      const res = await signInWithAdminGoogle();
      if (res.redirected) {
        return;
      }
      if (!res.idToken) {
        throw new Error('Google sign-in did not return an identity token.');
      }
      await exchangeGoogleToken(res.idToken);
    } catch (err) {
      const code =
        typeof err === 'object' && err !== null && 'code' in err
          ? String((err as { code?: unknown }).code)
          : '';
      if (code === 'auth/unauthorized-domain') {
        setError(
          `Add "${window.location.hostname}" to Firebase Console (flatos-aa660 -> Authentication -> Settings -> Authorized domains) to allow direct Gmail sign-in.`
        );
      } else if (code === 'auth/popup-closed-by-user') {
        setError('Gmail sign-in popup was closed before completing.');
      } else {
        setError(err instanceof Error ? err.message : 'Unable to sign in with Gmail right now.');
      }
    } finally {
      setGoogleLoading(false);
    }
  };

  const handlePasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (loading || googleLoading) return;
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
    <main className={styles.login}>
      <div className={styles.loginCard}>
        <div className={styles.loginPhoto}>
          <ShrabonLogo />
        </div>
        <div className={styles.loginForm}>
          <Link href="/" className={styles.backLink}>
            <ArrowLeft size={15} /> Customer website
          </Link>
          <h1>Admin Sign In</h1>
          <p>
            Sign in directly with your authorized Admin Gmail — no username or password needed.
          </p>

          <div className="space-y-4">
            <CrystalButton
              type="button"
              variant="secondary"
              size="lg"
              loading={googleLoading}
              onClick={handleGoogleSignIn}
              className="w-full justify-center bg-white text-[#111827] hover:bg-white/90 border-black/15 font-semibold shadow-sm"
            >
              <GoogleColorIcon />
              <span>Continue with Gmail</span>
            </CrystalButton>

            {error ? (
              <div
                role="alert"
                style={{
                  backgroundColor: 'var(--status-danger-bg)',
                  borderColor: 'var(--status-danger-border)',
                  color: 'var(--status-danger-text)',
                }}
                className="rounded-xl border p-3 text-xs leading-relaxed"
              >
                {error}
              </div>
            ) : null}

            <div className="pt-2 border-t border-[var(--glass-border-subtle)]">
              <button
                type="button"
                onClick={() => setShowPasswordLogin((v) => !v)}
                className="w-full py-2 flex items-center justify-between text-xs font-medium text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer transition-colors"
              >
                <span className="inline-flex items-center gap-1.5">
                  <ShieldCheck className="w-3.5 h-3.5" />
                  <span>Use backup password sign in</span>
                </span>
                <ChevronDown
                  className={`w-4 h-4 transition-transform ${showPasswordLogin ? 'rotate-180' : ''}`}
                />
              </button>

              {showPasswordLogin ? (
                <form onSubmit={handlePasswordSubmit} className="space-y-3.5 pt-3">
                  <CrystalField label="Admin Email">
                    <CrystalInput
                      type="email"
                      autoComplete="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="Enter authorized Gmail"
                      required
                    />
                  </CrystalField>

                  <CrystalField label="Password">
                    <CrystalInput
                      type="password"
                      autoComplete="current-password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Enter password"
                      required
                    />
                  </CrystalField>

                  <CrystalButton
                    type="submit"
                    variant="primary"
                    size="lg"
                    loading={loading}
                    className="w-full"
                  >
                    <Lock className="w-4 h-4" />
                    <span>Open Admin Panel</span>
                  </CrystalButton>
                </form>
              ) : null}
            </div>
          </div>
        </div>
      </div>
    </main>
  );
}
