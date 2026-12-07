'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import Script from 'next/script';
import { usePathname } from 'next/navigation';
import { AnimatePresence, motion } from 'framer-motion';
import { Cookie, ShieldCheck } from 'lucide-react';
import { useApp } from '@/components/providers/AppProvider';
import {
  applyAnalyticsConsent,
  GA_MEASUREMENT_ID,
  getSavedCookieConsent,
  trackPageView,
} from '@/lib/analytics/gtag';

export function GoogleAnalyticsAndConsent() {
  const pathname = usePathname();
  const { locale, installBannerOpen } = useApp();
  const [bannerVisible, setBannerVisible] = useState(false);

  const isAdminRoute = pathname?.startsWith('/admin');

  useEffect(() => {
    if (isAdminRoute) return;
    const saved = getSavedCookieConsent();
    if (saved === null) {
      const timer = setTimeout(() => setBannerVisible(true), 1200);
      return () => clearTimeout(timer);
    }
    if (saved === 'accepted') {
      applyAnalyticsConsent(true);
    }
  }, [isAdminRoute]);

  useEffect(() => {
    if (isAdminRoute || !pathname) return;
    trackPageView(pathname);
  }, [pathname, isAdminRoute]);

  if (isAdminRoute) {
    return null;
  }

  const choose = (accepted: boolean) => {
    applyAnalyticsConsent(accepted);
    setBannerVisible(false);
  };

  return (
    <>
      {GA_MEASUREMENT_ID ? (
        <Script
          src={`https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(GA_MEASUREMENT_ID)}`}
          strategy="afterInteractive"
        />
      ) : null}

      <AnimatePresence>
        {bannerVisible && !installBannerOpen ? (
          <motion.aside
            role="dialog"
            aria-label={locale === 'bn' ? 'কুকি ও বিশ্লেষণ সম্মতি' : 'Cookie & Analytics Consent'}
            initial={{ opacity: 0, y: 20, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 16, scale: 0.96 }}
            transition={{ type: 'spring', stiffness: 440, damping: 30 }}
            className="fixed bottom-[88px] lg:bottom-6 left-3 right-3 sm:right-auto sm:left-6 sm:w-[400px] z-40 safe-bottom"
          >
            <div className="ios-floating-dock rounded-[24px] p-4 space-y-3 border border-white/20">
              <div className="flex items-start gap-3">
                <span className="w-9 h-9 rounded-xl bg-white/10 border border-white/20 flex items-center justify-center shrink-0 text-[#f7c399]">
                  <Cookie className="w-4 h-4" />
                </span>
                <div className="space-y-1 min-w-0">
                  <div className="text-xs sm:text-sm font-bold text-white flex items-center gap-1.5">
                    <span>
                      {locale === 'bn' ? 'কুকি ও প্রাইভেসি পছন্দ' : 'Privacy & Cookie Preferences'}
                    </span>
                    <ShieldCheck className="w-3.5 h-3.5 text-emerald-300 shrink-0" />
                  </div>
                  <p className="text-[11px] sm:text-xs text-white/80 leading-relaxed">
                    {locale === 'bn'
                      ? 'আমরা বুকিং নিরাপত্তা ও সাইটের গতি উন্নত করতে অ্যানালিটিক্স কুকি ব্যবহার করি।'
                      : 'We use essential cookies for booking security and optional Google Analytics to measure performance.'}{' '}
                    <Link href="/policies" className="underline text-[#f7c399] hover:text-white">
                      {locale === 'bn' ? 'নীতিমালা দেখুন' : 'Privacy Policy'}
                    </Link>
                  </p>
                </div>
              </div>

              <div className="flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => choose(false)}
                  className="px-3.5 min-h-[38px] rounded-xl bg-white/10 hover:bg-white/15 border border-white/20 text-xs font-medium text-white cursor-pointer touch-manipulation"
                >
                  {locale === 'bn' ? 'শুধু প্রয়োজনীয়' : 'Essential Only'}
                </button>
                <button
                  type="button"
                  onClick={() => choose(true)}
                  className="ios-orb-fab px-4 min-h-[38px] rounded-xl text-xs font-bold cursor-pointer touch-manipulation"
                >
                  {locale === 'bn' ? 'সব গ্রহণ করুন' : 'Accept Cookies'}
                </button>
              </div>
            </div>
          </motion.aside>
        ) : null}
      </AnimatePresence>
    </>
  );
}
