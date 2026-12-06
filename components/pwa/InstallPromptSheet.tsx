'use client';

import React from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Download, PlusSquare, Share, Smartphone, X } from 'lucide-react';
import { useApp } from '@/components/providers/AppProvider';
import { CrystalModal } from '@/components/glass/CrystalCard';
import { CrystalButton } from '@/components/glass/CrystalButton';

export function InstallPromptSheet() {
  const {
    locale,
    messages,
    iosGuideOpen,
    setIosGuideOpen,
    canInstallAndroid,
    isIosSafari,
    isStandalone,
    promptInstall,
    installBannerOpen,
    dismissInstallBanner,
  } = useApp();

  return (
    <>
      {/* Automatic Dark iOS-Inspired App Install Notification Banner */}
      <AnimatePresence>
        {installBannerOpen && !isStandalone && !iosGuideOpen ? (
          <motion.aside
            role="region"
            aria-label={messages.pwa.installTitle}
            initial={{ opacity: 0, y: 24, scale: 0.94 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 20, scale: 0.94 }}
            transition={{ type: 'spring', stiffness: 460, damping: 28 }}
            className="fixed bottom-[88px] lg:bottom-6 left-3 right-3 sm:left-auto sm:right-6 sm:w-[388px] z-[60] safe-bottom"
          >
            <div className="ios-floating-dock crystal-sheen rounded-[24px] p-3.5 flex items-center gap-3">
              <img
                src="/images/brand-logo.png"
                alt="Ventures Travel App"
                className="w-11 h-11 rounded-2xl bg-white p-0.5 border border-white/25 shrink-0 object-contain"
              />
              <div className="min-w-0 flex-1">
                <div className="text-xs sm:text-sm font-bold text-white truncate">
                  {locale === 'bn' ? 'Ventures Travel অ্যাপ ইনস্টল করুন' : 'Install Ventures Travel App'}
                </div>
                <div className="text-[11px] text-white/70 leading-snug line-clamp-2">
                  {isIosSafari
                    ? locale === 'bn'
                      ? 'আইফোনে Safari → Share → Add to Home Screen চাপুন'
                      : 'Add to iPhone Home Screen for full app view'
                    : locale === 'bn'
                      ? 'এক ক্লিকে ফোনে অ্যাপ হিসেবে ব্যবহার করুন'
                      : '1-tap native app experience & instant booking'}
                </div>
              </div>
              <motion.button
                type="button"
                whileHover={{ scale: 1.04 }}
                whileTap={{ scale: 0.9 }}
                transition={{ type: 'spring', stiffness: 580, damping: 24 }}
                onClick={promptInstall}
                className="ios-orb-fab px-3.5 min-h-[38px] rounded-full text-xs font-bold inline-flex items-center gap-1.5 shrink-0 cursor-pointer touch-manipulation"
              >
                <Download className="w-3.5 h-3.5" />
                <span>{canInstallAndroid ? (locale === 'bn' ? 'ইনস্টল' : 'Install') : locale === 'bn' ? 'যোগ করুন' : 'Get App'}</span>
              </motion.button>
              <motion.button
                type="button"
                whileTap={{ scale: 0.86 }}
                onClick={dismissInstallBanner}
                aria-label="Dismiss install notification"
                className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 text-white/80 flex items-center justify-center shrink-0 cursor-pointer touch-manipulation"
              >
                <X className="w-4 h-4" />
              </motion.button>
            </div>
          </motion.aside>
        ) : null}
      </AnimatePresence>

      {/* Visual Install Guide Modal (iPhone Safari Add to Home Screen + Browser Fallback) */}
      <CrystalModal
        open={iosGuideOpen}
        onClose={() => setIosGuideOpen(false)}
        title={isIosSafari ? messages.pwa.iosGuideTitle : messages.pwa.installTitle}
      >
        <div className="space-y-4">
          <div className="ios-floating-dock rounded-2xl p-4 flex items-center gap-3">
            <img
              src="/images/brand-logo.png"
              alt="Ventures Travel App Icon"
              className="w-12 h-12 rounded-2xl bg-white p-1 border border-white/25 shrink-0 object-contain"
            />
            <div className="min-w-0">
              <div className="font-semibold text-sm text-white">Ventures Travel</div>
              <div className="text-xs text-white/70">
                Your Journey. Your Freedom. • Standalone Mobile App
              </div>
            </div>
          </div>

          {canInstallAndroid && !isStandalone ? (
            <CrystalButton variant="primary" className="w-full" onClick={promptInstall}>
              <Smartphone className="w-4 h-4" />
              <span>{messages.pwa.installAndroid}</span>
            </CrystalButton>
          ) : null}

          <ol className="space-y-2.5 text-sm">
            {isIosSafari
              ? messages.pwa.iosSteps.map((step, idx) => (
                  <li
                    key={idx}
                    className="glass-surface rounded-xl px-3.5 py-2.5 flex items-start gap-3"
                  >
                    <span className="w-6 h-6 rounded-full border border-[var(--glass-border-strong)] flex items-center justify-center text-xs font-semibold shrink-0">
                      {idx + 1}
                    </span>
                    <span className="text-[var(--text-secondary)] leading-relaxed">{step}</span>
                  </li>
                ))
              : [
                  locale === 'bn'
                    ? 'ব্রাউজারের মেনু (⋮ বা Share আইকন) খুলুন।'
                    : 'Open your browser menu (⋮ in Chrome/Edge or Share on iPhone Safari).',
                  locale === 'bn'
                    ? '"Install App" অথবা "Add to Home screen" অপশনটি চাপুন।'
                    : 'Tap "Install App" or "Add to Home screen".',
                  locale === 'bn'
                    ? 'ফোনের হোম স্ক্রিন থেকে শর্টকাট হিসেবে Ventures চালু করুন।'
                    : 'Launch Ventures Travel directly from your Home Screen in full-screen app mode.',
                ].map((step, idx) => (
                  <li
                    key={idx}
                    className="glass-surface rounded-xl px-3.5 py-2.5 flex items-start gap-3"
                  >
                    <span className="w-6 h-6 rounded-full border border-[var(--glass-border-strong)] flex items-center justify-center text-xs font-semibold shrink-0">
                      {idx + 1}
                    </span>
                    <span className="text-[var(--text-secondary)] leading-relaxed">{step}</span>
                  </li>
                ))}
          </ol>

          {isIosSafari ? (
            <div className="flex items-center gap-2 text-xs text-[var(--text-muted)] pt-1">
              <Share className="w-4 h-4 shrink-0" />
              <span>Safari Share</span>
              <span>→</span>
              <PlusSquare className="w-4 h-4 shrink-0" />
              <span>Add to Home Screen</span>
            </div>
          ) : null}

          <CrystalButton variant="secondary" className="w-full" onClick={() => setIosGuideOpen(false)}>
            {locale === 'bn' ? 'ঠিক আছে' : 'Got it'}
          </CrystalButton>
        </div>
      </CrystalModal>
    </>
  );
}
