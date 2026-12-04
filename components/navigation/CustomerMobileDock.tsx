'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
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

export function CustomerMobileDock({ whatsappNumber = '+8801700000000' }: { whatsappNumber?: string }) {
  const pathname = usePathname();
  const { locale, messages } = useApp();
  const [fabOpen, setFabOpen] = useState(false);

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

  return (
    <>
      <AnimatePresence>
        {fabOpen ? (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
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
                initial={{ opacity: 0, y: 20, scale: 0.9 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: 18, scale: 0.9 }}
                transition={{ type: 'spring', stiffness: 400, damping: 26 }}
                className="mb-4 grid grid-cols-2 gap-2.5 p-3 glass-modal rounded-3xl"
              >
                <div className="glass-highlight-overlay" />
                {fabActions.map((act, idx) => {
                  const Icon = act.icon;
                  const cardBody = (
                    <motion.div
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: idx * 0.04 }}
                      whileTap={{ scale: 0.94 }}
                      className="relative z-10 glass-interactive crystal-sheen rounded-2xl p-3 flex items-center gap-2.5 min-h-[48px]"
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
                    <Link key={act.label} href={act.href} onClick={() => setFabOpen(false)}>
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
            {leftItems.map((item) => {
              const Icon = item.icon;
              const active =
                item.href === '/' ? pathname === '/' : pathname.startsWith(item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className="relative min-h-[48px] rounded-2xl flex flex-col items-center justify-center gap-0.5 text-[10px] font-medium transition-transform active:scale-90"
                >
                  {active ? (
                    <motion.span
                      layoutId="cust-mobile-pill"
                      transition={{ type: 'spring', stiffness: 420, damping: 28 }}
                      className="absolute inset-1 rounded-xl bg-white/15 border border-white/25"
                    />
                  ) : null}
                  <Icon className={`relative z-10 w-4 h-4 ${active ? 'text-white' : 'text-[var(--skeuo-bezel-muted)]'}`} />
                  <span className={`relative z-10 ${active ? 'text-white font-semibold' : 'text-[var(--skeuo-bezel-muted)]'}`}>
                    {item.label}
                  </span>
                </Link>
              );
            })}

            {/* Bold Action-Focused Center FAB */}
            <div className="relative flex flex-col items-center justify-center -mt-7">
              <motion.button
                type="button"
                aria-label={messages.nav.bookNow}
                aria-expanded={fabOpen}
                whileHover={{ scale: 1.07, y: -2 }}
                whileTap={{ scale: 0.86 }}
                transition={{ type: 'spring', stiffness: 460, damping: 22 }}
                onClick={() => setFabOpen((o) => !o)}
                className="skeuo-dial fab-halo w-[60px] h-[60px] rounded-full flex flex-col items-center justify-center cursor-pointer border-2 border-white/80 relative"
              >
                <motion.span
                  animate={{ rotate: fabOpen ? 135 : 0 }}
                  transition={{ type: 'spring', stiffness: 420, damping: 24 }}
                  className="flex items-center justify-center"
                >
                  {fabOpen ? <Plus className="w-6 h-6 stroke-[2.6]" /> : <Car className="w-5 h-5 stroke-[2.3]" />}
                </motion.span>
                <span className="text-[8px] font-extrabold uppercase tracking-wider leading-none mt-0.5">
                  {fabOpen ? (locale === 'bn' ? 'বন্ধ' : 'Close') : (locale === 'bn' ? 'বুক' : 'Book')}
                </span>
              </motion.button>
            </div>

            {rightItems.map((item) => {
              const Icon = item.icon;
              const active = pathname.startsWith(item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className="relative min-h-[48px] rounded-2xl flex flex-col items-center justify-center gap-0.5 text-[10px] font-medium transition-transform active:scale-90"
                >
                  {active ? (
                    <motion.span
                      layoutId="cust-mobile-pill"
                      transition={{ type: 'spring', stiffness: 420, damping: 28 }}
                      className="absolute inset-1 rounded-xl bg-white/15 border border-white/25"
                    />
                  ) : null}
                  <Icon className={`relative z-10 w-4 h-4 ${active ? 'text-white' : 'text-[var(--skeuo-bezel-muted)]'}`} />
                  <span className={`relative z-10 ${active ? 'text-white font-semibold' : 'text-[var(--skeuo-bezel-muted)]'}`}>
                    {item.label}
                  </span>
                </Link>
              );
            })}
          </nav>
        </div>
      </div>
    </>
  );
}
