'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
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
import { ShrabonLogo } from '@/components/navigation/ShrabonLogo';

export function SiteHeader({
  brandName = 'Shrabon Motion',
  whatsappNumber = '+8801700000000',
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
      <div className="mx-auto max-w-7xl glass-surface-strong rounded-2xl px-3 sm:px-5 h-16 flex items-center justify-between gap-2">
        <div className="glass-highlight-overlay" />

        <Link
          href="/"
          className="relative z-10 min-h-[44px] flex items-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--focus-ring)] rounded-xl pr-2"
        >
          <ShrabonLogo brandName={brandName} />
        </Link>

        {/* Desktop Nav */}
        <nav aria-label="Primary" className="relative z-10 hidden lg:flex items-center gap-1">
          {navItems.map((item) => {
            const active =
              item.href === '/' ? pathname === '/' : pathname.startsWith(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`min-h-[40px] px-3.5 rounded-xl flex items-center text-sm font-medium transition-colors ${
                  active
                    ? 'glass-surface-elevated text-[var(--text-primary)]'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>

        {/* Controls */}
        <div className="relative z-10 flex items-center gap-1.5 sm:gap-2">
          {/* Language Selector */}
          <button
            type="button"
            onClick={() => setLocale(locale === 'en' ? 'bn' : 'en')}
            aria-label="Toggle language"
            className="glass-interactive min-h-[44px] px-2.5 sm:px-3 rounded-xl flex items-center gap-1.5 text-xs font-medium"
          >
            <Globe className="w-3.5 h-3.5 shrink-0" />
            <span>{locale === 'en' ? 'বাংলা' : 'EN'}</span>
          </button>

          {/* Theme Switcher */}
          <button
            type="button"
            onClick={cycleTheme}
            aria-label={`Switch theme (current: ${theme})`}
            title={`${messages.theme.label}: ${theme}`}
            className="glass-interactive min-h-[44px] min-w-[44px] px-2.5 rounded-xl flex items-center justify-center gap-1.5 text-xs font-medium"
          >
            {theme === 'dark' ? (
              <Moon className="w-4 h-4" />
            ) : theme === 'light' ? (
              <Sun className="w-4 h-4" />
            ) : (
              <Monitor className="w-4 h-4" />
            )}
            <span className="hidden xl:inline capitalize">{theme}</span>
          </button>

          {/* PWA Install Trigger (Android native prompt or iOS Safari guide) */}
          {showInstallBtn ? (
            <button
              type="button"
              onClick={promptInstall}
              className="hidden sm:inline-flex glass-interactive min-h-[44px] px-3 rounded-xl items-center gap-1.5 text-xs font-medium"
            >
              <Download className="w-3.5 h-3.5" />
              <span>App</span>
            </button>
          ) : null}

          {/* WhatsApp CTA */}
          <a
            href={whatsappHref}
            target="_blank"
            rel="noopener noreferrer"
            className="hidden md:inline-flex glass-interactive min-h-[44px] px-3.5 rounded-xl items-center gap-1.5 text-xs font-medium"
          >
            <MessageCircle className="w-3.5 h-3.5" />
            <span>WhatsApp</span>
          </a>

          {/* Primary Book CTA */}
          <Link
            href="/cars"
            style={{
              backgroundColor: 'var(--cta-primary-bg)',
              color: 'var(--cta-primary-text)',
              borderColor: 'var(--cta-primary-border)',
            }}
            className="hidden sm:inline-flex min-h-[44px] px-4 rounded-xl border items-center justify-center text-xs sm:text-sm font-semibold"
          >
            {messages.nav.bookNow}
          </Link>

          {/* Mobile Menu Toggle */}
          <button
            type="button"
            onClick={() => setMobileOpen((v) => !v)}
            aria-label="Toggle navigation menu"
            aria-expanded={mobileOpen}
            className="lg:hidden glass-interactive min-h-[44px] min-w-[44px] rounded-xl flex items-center justify-center"
          >
            {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Mobile Drawer */}
      {mobileOpen ? (
        <div className="lg:hidden mx-auto max-w-7xl mt-2 glass-modal rounded-2xl p-4 space-y-2">
          <div className="glass-highlight-overlay" />
          <div className="relative z-10 grid grid-cols-1 gap-1.5">
            {navItems.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setMobileOpen(false)}
                className="glass-interactive min-h-[44px] px-4 rounded-xl flex items-center justify-between text-sm font-medium"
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
        </div>
      ) : null}
    </header>
  );
}
