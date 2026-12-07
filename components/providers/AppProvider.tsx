'use client';

import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { AnimatePresence, MotionConfig, motion } from 'framer-motion';
import { useRouter } from 'next/navigation';
import { MotionScrollBar } from '@/components/motion/SkeuoMotionPrimitives';
import { trackEvent } from '@/lib/analytics/gtag';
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
  installBannerOpen: boolean;
  dismissInstallBanner: () => void;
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
  const [installBannerOpen, setInstallBannerOpen] = useState(false);

  const toast = useCallback((item: Omit<ToastItem, 'id'>) => {
    const id = Math.random().toString(36).slice(2);
    setToasts((prev) => [...prev, { ...item, id }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4500);
  }, []);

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

  useEffect(() => {
    const canvas = getComputedStyle(document.documentElement).getPropertyValue('--bg-canvas').trim();
    if (canvas) document.querySelector('meta[name="theme-color"]')?.setAttribute('content', canvas);
  }, [resolvedTheme]);

  // Register Service Worker, prevent accidental mobile pinch zoom, & manage auto-PWA prompt
  useEffect(() => {
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.register('/sw.js', { scope: '/' }).catch(() => {});
    }

    const ua = window.navigator.userAgent;
    const isIos =
      /iPhone|iPad|iPod/i.test(ua) ||
      (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
    const standalone =
      window.matchMedia('(display-mode: standalone)').matches ||
      Boolean((window.navigator as unknown as { standalone?: boolean }).standalone);
    setIsIosSafari(isIos);
    setIsStandalone(standalone);

    const wasDismissed =
      typeof window !== 'undefined' &&
      (sessionStorage.getItem('shrabon-install-dismissed') === '1' ||
        localStorage.getItem('shrabon-app-installed') === '1');

    let timer: ReturnType<typeof setTimeout> | undefined;
    if (!standalone && !wasDismissed) {
      timer = setTimeout(() => {
        setInstallBannerOpen(true);
      }, 950);
    }

    const onBeforeInstall = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
      if (!standalone && sessionStorage.getItem('shrabon-install-dismissed') !== '1') {
        setInstallBannerOpen(true);
      }
    };

    const onAppInstalled = () => {
      localStorage.setItem('shrabon-app-installed', '1');
      setDeferredPrompt(null);
      setInstallBannerOpen(false);
      setIosGuideOpen(false);
      setIsStandalone(true);
      trackEvent('app_installed');
      toast({
        title: 'Ventures Travel Installed',
        description: 'Added to your Home Screen for native app launch.',
        variant: 'success',
      });
    };

    const preventGesture = (e: Event) => {
      e.preventDefault();
    };

    window.addEventListener('beforeinstallprompt', onBeforeInstall);
    window.addEventListener('appinstalled', onAppInstalled);
    document.addEventListener('gesturestart', preventGesture, { passive: false });
    document.addEventListener('gesturechange', preventGesture, { passive: false });

    return () => {
      if (timer) clearTimeout(timer);
      window.removeEventListener('beforeinstallprompt', onBeforeInstall);
      window.removeEventListener('appinstalled', onAppInstalled);
      document.removeEventListener('gesturestart', preventGesture);
      document.removeEventListener('gesturechange', preventGesture);
    };
  }, [toast]);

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

  const dismissInstallBanner = useCallback(() => {
    setInstallBannerOpen(false);
    if (typeof window !== 'undefined') {
      sessionStorage.setItem('shrabon-install-dismissed', '1');
    }
  }, []);

  const promptInstall = useCallback(async () => {
    trackEvent('install_pwa_prompt');
    if (deferredPrompt) {
      await deferredPrompt.prompt();
      const choice = await deferredPrompt.userChoice;
      setDeferredPrompt(null);
      if (choice.outcome === 'accepted') {
        setInstallBannerOpen(false);
      }
      return;
    }
    if (!isStandalone) {
      setInstallBannerOpen(false);
      setIosGuideOpen(true);
    }
  }, [deferredPrompt, isStandalone]);

  return (
    <MotionConfig reducedMotion="user">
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
          installBannerOpen,
          dismissInstallBanner,
        }}
      >
        <MotionScrollBar />
        {children}
        {/* Pure Crystal Glass Animated Toast Stack */}
        <div
          aria-live="polite"
          className="fixed bottom-24 lg:bottom-5 right-4 z-[90] flex flex-col gap-2 max-w-[calc(100vw-2rem)] sm:max-w-sm safe-bottom pointer-events-none"
        >
          <AnimatePresence>
            {toasts.map((t) => (
              <motion.div
                key={t.id}
                initial={{ opacity: 0, y: 18, scale: 0.94 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, x: 32, scale: 0.94 }}
                transition={{ type: 'spring', stiffness: 380, damping: 26 }}
                className="pointer-events-auto glass-modal crystal-sheen rounded-2xl px-4 py-3 text-sm"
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
              </motion.div>
            ))}
          </AnimatePresence>
        </div>
      </AppContext.Provider>
    </MotionConfig>
  );
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) {
    throw new Error('useApp must be used within AppProvider');
  }
  return ctx;
}
