'use client';

import React from 'react';
import Link from 'next/link';
import { motion } from 'framer-motion';
import { ArrowUpRight, Smartphone } from 'lucide-react';
import { useApp } from '@/components/providers/AppProvider';
import { ShrabonLogo } from '@/components/navigation/ShrabonLogo';
import { BkashLogo, NagadLogo, RocketLogo } from '@/components/payments/PaymentMethodIcons';

export function SiteFooter({
  brandName = 'Shrabon Motion',
  phone = '+880 1700-000000',
  email = 'concierge@shrabonmotion.com',
  address = 'House 18, Road 11, Banani, Dhaka 1213, Bangladesh',
}: {
  brandName?: string;
  phone?: string;
  email?: string;
  address?: string;
}) {
  const { messages, setIosGuideOpen, canInstallAndroid, promptInstall } = useApp();

  const exploreLinks = [
    { href: '/cars', label: messages.nav.fleet },
    { href: '/about', label: messages.nav.about },
    { href: '/faq', label: messages.nav.faq },
    { href: '/policies', label: messages.nav.policies },
    { href: '/contact', label: messages.nav.contact },
  ];

  return (
    <footer className="mt-16 px-3 sm:px-6 pb-28 lg:pb-10 safe-bottom">
      <div className="mx-auto max-w-7xl glass-surface rounded-3xl p-6 sm:p-8">
        <div className="glass-highlight-overlay" />
        <div className="relative z-10 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-8">
          <div className="space-y-3">
            <ShrabonLogo brandName={brandName} showSubtitleOnMobile />
            <p className="text-xs sm:text-sm text-[var(--text-secondary)] leading-relaxed">
              {messages.brand.tagline}
            </p>
            <p className="text-xs text-[var(--text-muted)]">
              BDT (৳) • Bangladesh Luxury &amp; Executive Car Rental
            </p>
            <div className="flex flex-wrap items-center gap-2 pt-1">
              <BkashLogo className="h-7" />
              <NagadLogo className="h-7" />
              <RocketLogo className="h-7" />
            </div>
          </div>

          <div className="space-y-2.5">
            <h3 className="text-xs uppercase tracking-[0.16em] text-[var(--text-muted)] font-semibold">
              Explore
            </h3>
            <ul className="space-y-1.5 text-sm">
              {exploreLinks.map((lnk) => (
                <li key={lnk.href}>
                  <Link href={lnk.href} prefetch>
                    <motion.span
                      whileHover={{ x: 4 }}
                      whileTap={{ scale: 0.95 }}
                      transition={{ type: 'spring', stiffness: 560, damping: 28 }}
                      className="crystal-sheen inline-flex items-center gap-1.5 px-2.5 py-1.5 -ml-2.5 rounded-xl hover:bg-[var(--glass-bg-elevated)] transition-colors touch-manipulation"
                    >
                      <span>{lnk.label}</span>
                      <ArrowUpRight className="w-3.5 h-3.5 opacity-55" />
                    </motion.span>
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          <div className="space-y-2.5">
            <h3 className="text-xs uppercase tracking-[0.16em] text-[var(--text-muted)] font-semibold">
              Concierge Desk
            </h3>
            <p className="text-sm text-[var(--text-secondary)]">{address}</p>
            <p className="text-sm font-medium">{phone}</p>
            <p className="text-xs text-[var(--text-muted)]">{email}</p>
          </div>

          <div className="space-y-3">
            <h3 className="text-xs uppercase tracking-[0.16em] text-[var(--text-muted)] font-semibold">
              Install Mobile PWA
            </h3>
            <div className="flex flex-col gap-2">
              {canInstallAndroid ? (
                <motion.button
                  type="button"
                  whileHover={{ y: -2, scale: 1.015 }}
                  whileTap={{ scale: 0.93 }}
                  transition={{ type: 'spring', stiffness: 600, damping: 24 }}
                  onClick={promptInstall}
                  className="glass-interactive crystal-sheen min-h-[44px] px-3.5 rounded-xl flex items-center gap-2 text-xs font-medium cursor-pointer touch-manipulation"
                >
                  <Smartphone className="w-4 h-4 shrink-0" />
                  <span>{messages.pwa.installAndroid}</span>
                </motion.button>
              ) : null}
              <motion.button
                type="button"
                whileHover={{ y: -2, scale: 1.015 }}
                whileTap={{ scale: 0.93 }}
                transition={{ type: 'spring', stiffness: 600, damping: 24 }}
                onClick={() => setIosGuideOpen(true)}
                className="glass-interactive crystal-sheen min-h-[44px] px-3.5 rounded-xl flex items-center gap-2 text-xs font-medium text-left cursor-pointer touch-manipulation"
              >
                <Smartphone className="w-4 h-4 shrink-0" />
                <span>iPhone Safari Add to Home Screen</span>
              </motion.button>
              <Link href="/admin/login" prefetch>
                <motion.span
                  whileHover={{ x: 4 }}
                  whileTap={{ scale: 0.94 }}
                  transition={{ type: 'spring', stiffness: 580, damping: 26 }}
                  className="inline-flex items-center gap-1.5 text-xs text-[var(--text-muted)] hover:text-[var(--text-primary)] pt-1 touch-manipulation"
                >
                  <span>Admin Operations Portal</span>
                  <ArrowUpRight className="w-3.5 h-3.5" />
                </motion.span>
              </Link>
            </div>
          </div>
        </div>

        <div className="relative z-10 mt-8 pt-5 border-t border-[var(--glass-border-subtle)] flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 text-xs text-[var(--text-muted)]">
          <span>© {new Date().getFullYear()} {brandName}. All rights reserved.</span>
          <span>Pure Crystal Glass Architecture • Zero Customer Login Required</span>
        </div>
      </div>
    </footer>
  );
}
