'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Download,
  Globe,
  Menu,
  MessageCircle,
  Monitor,
  Moon,
  Sun,
  X,
} from 'lucide-react';
import { useApp } from '@/components/providers/AppProvider';
import { trackEvent } from '@/lib/analytics/gtag';
import { ShrabonLogo } from '@/components/navigation/ShrabonLogo';

export function SiteHeader({
  brandName = 'Ventures Travel',
  whatsappNumber = '+8801760366666',
}: {
  brandName?: string;
  whatsappNumber?: string;
}) {
  const pathname = usePathname();
  const {
    locale,
    setLocale,
    messages,
    theme,
    setTheme,
    canInstallAndroid,
    isIosSafari,
    isStandalone,
    promptInstall,
  } = useApp();
  const [mobileOpen, setMobileOpen] = useState(false);

  const navItems = [
    { href: '/', label: messages.nav.home },
    { href: '/cars', label: messages.nav.fleet },
    { href: '/about', label: messages.nav.about },
    { href: '/faq', label: messages.nav.faq },
    { href: '/policies', label: messages.nav.policies },
    { href: '/contact', label: messages.nav.contact },
  ];

  const cycleTheme = () => {
    const order = ['dark', 'light', 'system'] as const;
    const next = order[(order.indexOf(theme) + 1) % order.length];
    setTheme(next);
  };

  const whatsappHref = `https://wa.me/${whatsappNumber.replace(/[^\d]/g, '')}`;
  const showInstallBtn = !isStandalone && (canInstallAndroid || isIosSafari);

  return (
    <header className="sticky top-0 z-50 safe-top px-3 sm:px-6 pt-3">
      {/* Tactile Skeuomorphic + Pure Crystal Top Hardware Command Capsule */}
      <motion.div
        initial={false}
        animate={{ y: 0, opacity: 1 }}
        transition={{ type: 'spring', stiffness: 420, damping: 28 }}
        className="mx-auto max-w-7xl skeuo-bezel rounded-full px-2.5 sm:px-4 h-14 sm:h-16 flex items-center justify-between gap-1.5 sm:gap-2 overflow-hidden"
      >
        <div className="glass-highlight-overlay rounded-full" />

        <Link
          href="/"
          prefetch
          className="relative z-10 min-w-0 shrink min-h-[44px] flex items-center gap-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--focus-ring)] rounded-full pr-1 transition-transform active:scale-95 touch-manipulation"
        >
          <ShrabonLogo brandName={brandName} />
        </Link>

        {/* Desktop Nav with Sliding Hardware Pill Thumb */}
        <nav aria-label="Primary" className="relative z-10 hidden xl:flex items-center gap-1 bg-black/25 rounded-full p-1 border border-white/10">
          {navItems.map((item) => {
            const active =
              item.href === '/' ? pathname === '/' : pathname.startsWith(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? 'page' : undefined}
                className={`relative min-h-[44px] px-3.5 rounded-full flex items-center text-xs sm:text-sm font-medium transition-colors ${
                  active ? 'text-[#0a0a0d] font-semibold' : 'text-white/75 hover:text-white'
                }`}
              >
                {active ? (
                  <motion.span
                    layoutId="public-nav-pill"
                    transition={{ type: 'spring', stiffness: 420, damping: 28 }}
                    className="skeuo-dial absolute inset-0 rounded-full"
                  />
                ) : null}
                <span className="relative z-10">{item.label}</span>
              </Link>
            );
          })}
        </nav>

        {/* Tactile Hardware Dial Controls */}
        <div className="relative z-10 shrink-0 flex items-center gap-1 sm:gap-2">
          <motion.button
            type="button"
            whileHover={{ scale: 1.05 }}
            whileTap={{ scale: 0.88 }}
            transition={{ type: 'spring', stiffness: 600, damping: 26 }}
            onClick={() => setLocale(locale === 'en' ? 'bn' : 'en')}
            aria-label="Toggle language"
            className="min-h-[44px] sm:min-h-[44px] px-2.5 sm:px-3 rounded-full bg-white/10 hover:bg-white/15 border border-white/20 text-white flex items-center gap-1.5 text-[11px] sm:text-xs font-medium cursor-pointer shrink-0 touch-manipulation"
          >
            <Globe className="w-3.5 h-3.5 shrink-0" />
            <span className="whitespace-nowrap">{locale === 'en' ? 'বাংলা' : 'EN'}</span>
          </motion.button>

          <motion.button
            type="button"
            whileHover={{ scale: 1.08 }}
            whileTap={{ scale: 0.86, rotate: 90 }}
            transition={{ type: 'spring', stiffness: 560, damping: 24 }}
            onClick={cycleTheme}
            aria-label={`Switch theme (current: ${theme})`}
            title={`${messages.theme.label}: ${theme}`}
            className="min-h-[44px] min-w-[44px] sm:min-h-[44px] sm:min-w-[44px] px-2 sm:px-2.5 rounded-full bg-white/10 hover:bg-white/15 border border-white/20 text-white flex items-center justify-center gap-1.5 text-xs font-medium cursor-pointer shrink-0 touch-manipulation"
          >
            {theme === 'dark' ? (
              <Moon className="w-4 h-4" />
            ) : theme === 'light' ? (
              <Sun className="w-4 h-4" />
            ) : (
              <Monitor className="w-4 h-4" />
            )}
            <span className="hidden xl:inline capitalize">{theme}</span>
          </motion.button>

          {showInstallBtn ? (
            <motion.button
              type="button"
              whileHover={{ scale: 1.05 }}
              whileTap={{ scale: 0.92 }}
              onClick={promptInstall}
              className="hidden sm:inline-flex min-h-[44px] px-3 rounded-full bg-white/10 hover:bg-white/15 border border-white/20 text-white items-center gap-1.5 text-xs font-medium cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span>App</span>
            </motion.button>
          ) : null}

          <motion.a
            whileHover={{ scale: 1.04, y: -1 }}
            whileTap={{ scale: 0.94 }}
            href={whatsappHref}
            target="_blank"
            rel="noopener noreferrer"
            onClick={() => trackEvent('whatsapp_click', { location: 'header_desktop' })}
            className="hidden md:inline-flex min-h-[44px] px-3.5 rounded-full bg-white/10 hover:bg-white/15 border border-white/20 text-white items-center gap-1.5 text-xs font-medium"
          >
            <MessageCircle className="w-3.5 h-3.5" />
            <span>WhatsApp</span>
          </motion.a>

          <Link
            href="/cars"
            className="hidden sm:inline-flex skeuo-dial crystal-sheen min-h-[44px] px-4 rounded-full items-center justify-center text-xs sm:text-sm font-bold hover:-translate-y-0.5 active:scale-95 transition-transform"
          >
            {messages.nav.bookNow}
          </Link>

          <motion.button
            type="button"
            whileTap={{ scale: 0.86 }}
            transition={{ type: 'spring', stiffness: 600, damping: 24 }}
            onClick={() => setMobileOpen((v) => !v)}
            aria-label="Toggle navigation menu"
            aria-expanded={mobileOpen}
            className="xl:hidden skeuo-dial h-11 w-11 sm:min-h-[44px] sm:min-w-[44px] rounded-full flex items-center justify-center cursor-pointer shrink-0 touch-manipulation"
          >
            {mobileOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
          </motion.button>
        </div>
      </motion.div>

      <AnimatePresence>
        {mobileOpen ? (
          <motion.div
            initial={{ opacity: 0, y: -10, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -10, scale: 0.97 }}
            transition={{ type: 'spring', stiffness: 360, damping: 26 }}
            className="xl:hidden mx-auto max-w-7xl mt-2 glass-modal rounded-3xl p-4 space-y-2"
          >
            <div className="glass-highlight-overlay" />
            <div className="relative z-10 grid grid-cols-1 gap-1.5">
              {navItems.map((item) => (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setMobileOpen(false)}
                  className="glass-interactive crystal-sheen min-h-[44px] px-4 rounded-xl flex items-center justify-between text-sm font-medium active:scale-[0.98]"
                >
                  <span>{item.label}</span>
                  <span className="text-[var(--text-muted)]">→</span>
                </Link>
              ))}
              <div className="pt-2 grid grid-cols-2 gap-2">
                <a
                  href={whatsappHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() => trackEvent('whatsapp_click', { location: 'header_mobile_drawer' })}
                  className="glass-interactive min-h-[44px] px-3 rounded-xl flex items-center justify-center gap-2 text-xs font-medium"
                >
                  <MessageCircle className="w-4 h-4" />
                  <span>WhatsApp</span>
                </a>
                <Link
                  href="/cars"
                  onClick={() => setMobileOpen(false)}
                  style={{
                    backgroundColor: 'var(--cta-primary-bg)',
                    color: 'var(--cta-primary-text)',
                  }}
                  className="min-h-[44px] px-3 rounded-xl flex items-center justify-center text-xs font-semibold"
                >
                  {messages.nav.bookNow}
                </Link>
              </div>
              {showInstallBtn ? (
                <button
                  type="button"
                  onClick={() => {
                    setMobileOpen(false);
                    promptInstall();
                  }}
                  className="glass-interactive min-h-[44px] px-4 rounded-xl flex items-center justify-center gap-2 text-xs font-medium"
                >
                  <Download className="w-4 h-4" />
                  <span>{messages.pwa.installTitle}</span>
                </button>
              ) : null}
            </div>
          </motion.div>
        ) : null}
      </AnimatePresence>
    </header>
  );
}
