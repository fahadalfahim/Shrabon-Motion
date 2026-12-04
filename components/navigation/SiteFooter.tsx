'use client';

import React from 'react';
import Link from 'next/link';
import { Smartphone } from 'lucide-react';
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

  return (
    <footer className="mt-16 px-3 sm:px-6 pb-28 lg:pb-10 safe-bottom">
      <div className="mx-auto max-w-7xl glass-surface rounded-3xl p-6 sm:p-8">
        <div className="glass-highlight-overlay" />
        <div className="relative z-10 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-8">
          <div className="space-y-3">
            <ShrabonLogo brandName={brandName} />
            <p className="text-xs sm:text-sm text-[var(--text-secondary)] leading-relaxed">
              {messages.brand.tagline}
            </p>
            <p className="text-xs text-[var(--text-muted)]">
              BDT (৳) • Bangladesh Luxury &amp; Executive Car Rental
            </p>
            <div className="flex flex-wrap items-center gap-1.5 pt-1">
              <BkashLogo className="h-6" />
              <NagadLogo className="h-6" />
              <RocketLogo className="h-6" />
            </div>
          </div>

          <div className="space-y-2.5">
            <h3 className="text-xs uppercase tracking-[0.16em] text-[var(--text-muted)] font-semibold">
              Explore
            </h3>
            <ul className="space-y-1.5 text-sm">
              <li><Link href="/cars" className="hover:underline">{messages.nav.fleet}</Link></li>
              <li><Link href="/about" className="hover:underline">{messages.nav.about}</Link></li>
              <li><Link href="/faq" className="hover:underline">{messages.nav.faq}</Link></li>
              <li><Link href="/policies" className="hover:underline">{messages.nav.policies}</Link></li>
              <li><Link href="/contact" className="hover:underline">{messages.nav.contact}</Link></li>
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
                <button
                  type="button"
                  onClick={promptInstall}
                  className="glass-interactive min-h-[44px] px-3.5 rounded-xl flex items-center gap-2 text-xs font-medium"
                >
                  <Smartphone className="w-4 h-4" />
                  <span>{messages.pwa.installAndroid}</span>
                </button>
              ) : null}
              <button
                type="button"
                onClick={() => setIosGuideOpen(true)}
                className="glass-interactive min-h-[44px] px-3.5 rounded-xl flex items-center gap-2 text-xs font-medium text-left"
              >
                <Smartphone className="w-4 h-4 shrink-0" />
                <span>iPhone Safari Add to Home Screen</span>
              </button>
              <Link
                href="/admin/login"
                className="text-xs text-[var(--text-muted)] hover:text-[var(--text-primary)] pt-1"
              >
                Admin Operations Portal →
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
