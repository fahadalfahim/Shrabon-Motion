'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { AnimatePresence, motion } from 'framer-motion';
import {
  CalendarCheck,
  Car,
  HelpCircle,
  Home,
  MessageCircle,
  Phone,
  Plus,
  Sparkles,
} from 'lucide-react';
import { useApp } from '@/components/providers/AppProvider';

const DOCK_SPRING = {
  type: 'spring' as const,
  stiffness: 720,
  damping: 32,
  mass: 0.42,
};

export function CustomerMobileDock({ whatsappNumber = '+8801700000000' }: { whatsappNumber?: string }) {
  const pathname = usePathname();
  const router = useRouter();
  const { locale, messages } = useApp();
  const [fabOpen, setFabOpen] = useState(false);
  const [pendingHref, setPendingHref] = useState<string | null>(null);

  const whatsappHref = `https://wa.me/${whatsappNumber.replace(/[^\d]/g, '')}`;

  const leftItems = [
    { href: '/', label: locale === 'bn' ? 'হোম' : 'Home', icon: Home },
    { href: '/cars', label: locale === 'bn' ? 'ফ্লিট' : 'Fleet', icon: Car },
  ];
  const rightItems = [
    { href: '/faq', label: locale === 'bn' ? 'প্রশ্ন' : 'FAQ', icon: HelpCircle },
    { href: '/contact', label: locale === 'bn' ? 'যোগাযোগ' : 'Contact', icon: Phone },
  ];

  const fabActions = [
    {
      href: '/cars',
      label: locale === 'bn' ? 'তাৎক্ষণিক বুকিং' : 'Instant Book',
      icon: Sparkles,
      external: false,
    },
    {
      href: '/cars?onlyAvailable=true',
      label: locale === 'bn' ? 'ফাঁকা গাড়ি দেখুন' : 'Check Availability',
      icon: CalendarCheck,
      external: false,
    },
    {
      href: whatsappHref,
      label: locale === 'bn' ? 'হোয়াটসঅ্যাপ সাপোর্ট' : 'WhatsApp VIP',
      icon: MessageCircle,
      external: true,
    },
    {
      href: '/policies',
      label: locale === 'bn' ? 'ভাড়ার শর্তাবলি' : 'Rental Policies',
      icon: HelpCircle,
      external: false,
    },
  ];

  // Clear optimistic pill state whenever route completes, and warm route cache immediately
  useEffect(() => {
    setPendingHref(null);
  }, [pathname]);

  useEffect(() => {
    const routes = ['/', '/cars', '/faq', '/contact', '/policies', '/cars?onlyAvailable=true'];
    routes.forEach((r) => router.prefetch(r));
  }, [router]);

  const effectivePath = pendingHref ?? pathname;

  const isTabActive = (href: string) =>
    href === '/' ? effectivePath === '/' : effectivePath.startsWith(href);

  const triggerDockTap = (href: string) => {
    setPendingHref(href);
    setFabOpen(false);
  };

  const renderDockTab = (item: { href: string; label: string; icon: React.ComponentType<{ className?: string }> }) => {
    const Icon = item.icon;
    const active = isTabActive(item.href);
    return (
      <Link
        key={item.href}
        href={item.href}
        prefetch
        onPointerDown={() => triggerDockTap(item.href)}
        onClick={() => triggerDockTap(item.href)}
        className="relative min-h-[50px] rounded-2xl flex flex-col items-center justify-center gap-0.5 text-[10px] font-medium touch-manipulation select-none"
      >
        {active ? (
          <motion.span
            layoutId="cust-mobile-pill"
            transition={DOCK_SPRING}
            className="absolute inset-1 rounded-xl bg-white/15 border border-white/30 shadow-[inset_0_1px_0_rgba(255,255,255,0.28)]"
          />
        ) : null}
        {active ? (
          <motion.span
            layoutId="cust-mobile-glowbar"
            transition={DOCK_SPRING}
            className="absolute top-1.5 w-5 h-[2.5px] rounded-full bg-white shadow-[0_0_10px_rgba(255,255,255,0.9)]"
          />
        ) : null}
        <motion.div
          animate={active ? { y: -2, scale: 1.15 } : { y: 0, scale: 1 }}
          whileTap={{ scale: 0.78 }}
          transition={DOCK_SPRING}
          className="relative z-10 flex items-center justify-center"
        >
          <Icon className={`w-4 h-4 transition-colors duration-100 ${active ? 'text-white' : 'text-[var(--skeuo-bezel-muted)]'}`} />
        </motion.div>
        <span
          className={`relative z-10 transition-colors duration-100 ${
            active ? 'text-white font-semibold' : 'text-[var(--skeuo-bezel-muted)]'
          }`}
        >
          {item.label}
        </span>
      </Link>
    );
  };

  return (
    <>
      <AnimatePresence>
        {fabOpen ? (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.14 }}
            onClick={() => setFabOpen(false)}
            className="lg:hidden fixed inset-0 z-40 bg-black/55"
          />
        ) : null}
      </AnimatePresence>

      <div className="lg:hidden fixed bottom-2.5 left-3 right-3 z-50 safe-bottom pointer-events-none">
        <div className="mx-auto max-w-md relative pointer-events-auto">
          {/* Action-Focused Radial Pop Fan above Center FAB */}
          <AnimatePresence>
            {fabOpen ? (
              <motion.div
                initial={{ opacity: 0, y: 16, scale: 0.92 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: 12, scale: 0.92 }}
                transition={{ type: 'spring', stiffness: 620, damping: 30, mass: 0.5 }}
                className="mb-3.5 grid grid-cols-2 gap-2.5 p-3 glass-modal rounded-3xl"
              >
                <div className="glass-highlight-overlay" />
                {fabActions.map((act, idx) => {
                  const Icon = act.icon;
                  const cardBody = (
                    <motion.div
                      initial={{ opacity: 0, y: 8, scale: 0.95 }}
                      animate={{ opacity: 1, y: 0, scale: 1 }}
                      transition={{ delay: idx * 0.025, type: 'spring', stiffness: 550, damping: 28 }}
                      whileHover={{ y: -2, scale: 1.02 }}
                      whileTap={{ scale: 0.91 }}
                      className="relative z-10 glass-interactive crystal-sheen rounded-2xl p-3 flex items-center gap-2.5 min-h-[48px] touch-manipulation"
                    >
                      <span className="skeuo-dial w-8 h-8 rounded-full flex items-center justify-center shrink-0">
                        <Icon className="w-4 h-4" />
                      </span>
                      <span className="text-xs font-semibold leading-tight">{act.label}</span>
                    </motion.div>
                  );
                  return act.external ? (
                    <a
                      key={act.label}
                      href={act.href}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={() => setFabOpen(false)}
                    >
                      {cardBody}
                    </a>
                  ) : (
                    <Link
                      key={act.label}
                      href={act.href}
                      prefetch
                      onPointerDown={() => setPendingHref(act.href)}
                      onClick={() => setFabOpen(false)}
                    >
                      {cardBody}
                    </Link>
                  );
                })}
              </motion.div>
            ) : null}
          </AnimatePresence>

          {/* Tactile Skeuomorphic Pill Bar + Elevated Bold Center FAB */}
          <nav
            aria-label="Mobile Navigation"
            className="skeuo-bezel rounded-[26px] px-2 py-1.5 grid grid-cols-5 items-center relative"
          >
            {leftItems.map(renderDockTab)}

            {/* Bold Action-Focused Center FAB */}
            <div className="relative flex flex-col items-center justify-center -mt-7">
              <motion.button
                type="button"
                aria-label={messages.nav.bookNow}
                aria-expanded={fabOpen}
                whileHover={{ scale: 1.08, y: -2 }}
                whileTap={{ scale: 0.84 }}
                transition={{ type: 'spring', stiffness: 640, damping: 24 }}
                onClick={() => setFabOpen((o) => !o)}
                className="skeuo-dial fab-halo w-[60px] h-[60px] rounded-full flex flex-col items-center justify-center cursor-pointer border-2 border-white/85 relative touch-manipulation"
              >
                <AnimatePresence mode="wait" initial={false}>
                  {fabOpen ? (
                    <motion.span
                      key="close"
                      initial={{ rotate: -90, scale: 0.6, opacity: 0 }}
                      animate={{ rotate: 45, scale: 1, opacity: 1 }}
                      exit={{ rotate: 90, scale: 0.6, opacity: 0 }}
                      transition={{ duration: 0.14 }}
                      className="flex items-center justify-center"
                    >
                      <Plus className="w-6 h-6 stroke-[2.6]" />
                    </motion.span>
                  ) : (
                    <motion.span
                      key="car"
                      initial={{ scale: 0.7, opacity: 0 }}
                      animate={{ scale: 1, opacity: 1 }}
                      exit={{ scale: 0.7, opacity: 0 }}
                      transition={{ duration: 0.14 }}
                      className="flex items-center justify-center"
                    >
                      <Car className="w-5 h-5 stroke-[2.3]" />
                    </motion.span>
                  )}
                </AnimatePresence>
                <span className="text-[8px] font-extrabold uppercase tracking-wider leading-none mt-0.5">
                  {fabOpen ? (locale === 'bn' ? 'বন্ধ' : 'Close') : (locale === 'bn' ? 'বুক' : 'Book')}
                </span>
              </motion.button>
            </div>

            {rightItems.map(renderDockTab)}
          </nav>
        </div>
      </div>
    </>
  );
}
