'use client';

import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import en from '@/locales/en.json';
import bn from '@/locales/bn.json';
import type { Locale, ThemeMode } from '@/types';

interface ToastItem {
  id: string;
  title: string;
  description?: string;
  variant?: 'default' | 'success' | 'error';
}

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

interface AppContextValue {
  locale: Locale;
  setLocale: (l: Locale) => Promise<void>;
  messages: typeof en;
  theme: ThemeMode;
  resolvedTheme: 'dark' | 'light';
  setTheme: (t: ThemeMode) => void;
  toast: (t: Omit<ToastItem, 'id'>) => void;
  canInstallAndroid: boolean;
  isIosSafari: boolean;
  isStandalone: boolean;
  promptInstall: () => Promise<void>;
  iosGuideOpen: boolean;
  setIosGuideOpen: (open: boolean) => void;
}

const AppContext = createContext<AppContextValue | null>(null);

export function AppProvider({
  children,
  initialLocale,
}: {
  children: React.ReactNode;
  initialLocale: Locale;
}) {
  const router = useRouter();
  const [locale, setLocaleState] = useState<Locale>(initialLocale);
  const [theme, setThemeState] = useState<ThemeMode>('system');
  const [resolvedTheme, setResolvedTheme] = useState<'dark' | 'light'>('dark');
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [isIosSafari, setIsIosSafari] = useState(false);
  const [isStandalone, setIsStandalone] = useState(false);
  const [iosGuideOpen, setIosGuideOpen] = useState(false);

  // Sync theme on mount & media change
  useEffect(() => {
    const saved = (localStorage.getItem('shrabon-theme') as ThemeMode | null) || 'dark';
    setThemeState(saved);

    const applyTheme = (mode: ThemeMode) => {
      const systemDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
      const actual: 'dark' | 'light' = mode === 'system' ? (systemDark ? 'dark' : 'light') : mode;
      document.documentElement.setAttribute('data-theme', actual);
      setResolvedTheme(actual);
    };

    applyTheme(saved);
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const onChange = () => {
      const current = (localStorage.getItem('shrabon-theme') as ThemeMode | null) || 'dark';
      if (current === 'system') applyTheme('system');
    };
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  // Register Service Worker & detect Android / iOS PWA capabilities
  useEffect(() => {
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.register('/sw.js', { scope: '/' }).catch(() => {});
    }

    const ua = window.navigator.userAgent;
    const isIos = /iPhone|iPad|iPod/i.test(ua);
    const standalone =
      window.matchMedia('(display-mode: standalone)').matches ||
      Boolean((window.navigator as unknown as { standalone?: boolean }).standalone);
    setIsIosSafari(isIos);
    setIsStandalone(standalone);

    const onBeforeInstall = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    };
    window.addEventListener('beforeinstallprompt', onBeforeInstall);
    return () => window.removeEventListener('beforeinstallprompt', onBeforeInstall);
  }, []);

  const setTheme = useCallback((mode: ThemeMode) => {
    localStorage.setItem('shrabon-theme', mode);
    setThemeState(mode);
    const systemDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
    const actual: 'dark' | 'light' = mode === 'system' ? (systemDark ? 'dark' : 'light') : mode;
    document.documentElement.setAttribute('data-theme', actual);
    setResolvedTheme(actual);
  }, []);

  const setLocale = useCallback(
    async (next: Locale) => {
      setLocaleState(next);
      await fetch('/api/locale', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ locale: next }),
      });
      router.refresh();
    },
    [router]
  );

  const toast = useCallback((item: Omit<ToastItem, 'id'>) => {
    const id = Math.random().toString(36).slice(2);
    setToasts((prev) => [...prev, { ...item, id }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4500);
  }, []);

  const promptInstall = useCallback(async () => {
    if (deferredPrompt) {
      await deferredPrompt.prompt();
      await deferredPrompt.userChoice;
      setDeferredPrompt(null);
      return;
    }
    if (isIosSafari && !isStandalone) {
      setIosGuideOpen(true);
    }
  }, [deferredPrompt, isIosSafari, isStandalone]);

  return (
    <AppContext.Provider
      value={{
        locale,
        setLocale,
        messages: locale === 'bn' ? bn : en,
        theme,
        resolvedTheme,
        setTheme,
        toast,
        canInstallAndroid: Boolean(deferredPrompt),
        isIosSafari,
        isStandalone,
        promptInstall,
        iosGuideOpen,
        setIosGuideOpen,
      }}
    >
      {children}
      {/* Pure Crystal Glass Toast Stack */}
      <div
        aria-live="polite"
        className="fixed bottom-4 right-4 z-[90] flex flex-col gap-2 max-w-[calc(100vw-2rem)] sm:max-w-sm safe-bottom pointer-events-none"
      >
        {toasts.map((t) => (
          <div
            key={t.id}
            className="pointer-events-auto glass-modal rounded-2xl px-4 py-3 text-sm transition-all"
            style={{
              borderColor:
                t.variant === 'error'
                  ? 'var(--status-danger-border)'
                  : t.variant === 'success'
                    ? 'var(--status-success-border)'
                    : 'var(--glass-border-strong)',
            }}
          >
            <div className="glass-highlight-overlay" />
            <div className="relative z-10 font-semibold">{t.title}</div>
            {t.description ? (
              <div className="relative z-10 mt-0.5 text-xs text-[var(--text-secondary)]">
                {t.description}
              </div>
            ) : null}
          </div>
        ))}
      </div>
    </AppContext.Provider>
  );
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}
