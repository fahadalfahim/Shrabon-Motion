'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { motion } from 'framer-motion';
import { ArrowUpRight, Car, HelpCircle, Home, Phone, ShieldCheck, Smartphone } from 'lucide-react';
import { useApp } from '@/components/providers/AppProvider';
import { ShrabonLogo } from '@/components/navigation/ShrabonLogo';
import { BkashLogo, NagadLogo, RocketLogo } from '@/components/payments/PaymentMethodIcons';

const IOS_SPRING = {
  type: 'spring' as const,
  stiffness: 500,
  damping: 32,
  mass: 0.5,
};

export function SiteFooter({
  brandName = 'Ventures Travel',
  phone = '+880 1760-366666',
  email = 'info@venturestravel.com',
  address = 'Lake City Concord Shopping Complex, Khilkhet, Dhaka 1229',
  founderName = 'Syed Rasekul Islam',
  founderTitle = 'Founder & CEO',
}: {
  brandName?: string;
  phone?: string;
  email?: string;
  address?: string;
  founderName?: string;
  founderTitle?: string;
}) {
  const pathname = usePathname();
  const { locale, messages, setIosGuideOpen, canInstallAndroid, promptInstall } = useApp();
  const [hoveredDock, setHoveredDock] = useState<string | null>(null);

  const exploreLinks = [
    { href: '/cars', label: messages.nav.fleet },
    { href: '/about', label: messages.nav.about },
    { href: '/faq', label: messages.nav.faq },
    { href: '/policies', label: messages.nav.policies },
    { href: '/contact', label: messages.nav.contact },
  ];

  const floatingQuickDock = [
    { href: '/', label: locale === 'bn' ? 'হোম' : 'Home', icon: Home },
    { href: '/cars', label: locale === 'bn' ? 'ফ্লিট' : 'Fleet', icon: Car },
    { href: '/faq', label: locale === 'bn' ? 'প্রশ্ন' : 'FAQ', icon: HelpCircle },
    { href: '/contact', label: locale === 'bn' ? 'যোগাযোগ' : 'Contact', icon: Phone },
    { href: '/admin/login', label: 'Admin', icon: ShieldCheck },
  ];

  return (
    <footer className="mt-16 px-3 sm:px-6 pb-28 lg:pb-12 safe-bottom">
      <div className="mx-auto max-w-7xl space-y-4">
        {/* Smooth Dark iOS Floating Quick Dock Bar */}
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.2 }}
          transition={IOS_SPRING}
          className="hidden sm:flex justify-center"
        >
          <div
            onMouseLeave={() => setHoveredDock(null)}
            className="ios-floating-dock rounded-full p-1.5 inline-flex items-center gap-1"
          >
            {floatingQuickDock.map((item) => {
              const Icon = item.icon;
              const active = hoveredDock
                ? hoveredDock === item.href
                : item.href === '/'
                  ? pathname === '/'
                  : pathname.startsWith(item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  prefetch
                  onMouseEnter={() => setHoveredDock(item.href)}
                  className="relative px-4 py-2 rounded-full inline-flex items-center gap-2 text-xs font-medium text-white/80 hover:text-white transition-colors touch-manipulation"
                >
                  {active ? (
                    <motion.span
                      layoutId="footer-ios-dock-pill"
                      transition={IOS_SPRING}
                      className="ios-dock-pill absolute inset-0 rounded-full"
                    />
                  ) : null}
                  <motion.span
                    whileHover={{ scale: 1.1 }}
                    whileTap={{ scale: 0.9 }}
                    className="relative z-10 inline-flex items-center gap-1.5"
                  >
                    <Icon className="w-3.5 h-3.5" />
                    <span>{item.label}</span>
                  </motion.span>
                </Link>
              );
            })}
          </div>
        </motion.div>

        {/* Dark iOS-Inspired Floating Surface Footer */}
        <div className="ios-floating-dock rounded-[30px] p-6 sm:p-8 text-[#f8f9fc]">
          <div className="relative z-10 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-8">
            <div className="space-y-3">
              <ShrabonLogo brandName={brandName} showSubtitleOnMobile />
              <p className="text-xs sm:text-sm text-white/75 leading-relaxed">
                {messages.brand.tagline}
              </p>
              <p className="text-xs text-white/55">
                BDT (৳) • Bangladesh Luxury &amp; Executive Car Rental
              </p>
              <div className="flex flex-wrap items-center gap-2 pt-1">
                <BkashLogo className="h-7" />
                <NagadLogo className="h-7" />
                <RocketLogo className="h-7" />
              </div>
            </div>

            <div className="space-y-2.5">
              <h3 className="text-xs uppercase tracking-[0.16em] text-white/50 font-semibold">
                Explore
              </h3>
              <ul className="space-y-1.5 text-sm">
                {exploreLinks.map((lnk) => (
                  <li key={lnk.href}>
                    <Link href={lnk.href} prefetch>
                      <motion.span
                        whileHover={{ x: 4 }}
                        whileTap={{ scale: 0.94 }}
                        transition={IOS_SPRING}
                        className="crystal-sheen inline-flex items-center gap-1.5 px-2.5 py-1.5 -ml-2.5 rounded-xl text-white/85 hover:text-white hover:bg-white/10 transition-colors touch-manipulation"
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
              <h3 className="text-xs uppercase tracking-[0.16em] text-white/50 font-semibold">
                Concierge &amp; Leadership
              </h3>
              <p className="text-xs font-semibold text-white/90">
                {founderName} <span className="text-white/55 font-normal">({founderTitle})</span>
              </p>
              <p className="text-sm text-white/80">{address}</p>
              <p className="text-sm font-medium text-white">{phone}</p>
              <p className="text-xs text-white/55">{email}</p>
            </div>

            <div className="space-y-3">
              <h3 className="text-xs uppercase tracking-[0.16em] text-white/50 font-semibold">
                Install Mobile App
              </h3>
              <div className="flex flex-col gap-2">
                <motion.button
                  type="button"
                  whileHover={{ y: -2, scale: 1.015 }}
                  whileTap={{ scale: 0.93 }}
                  transition={IOS_SPRING}
                  onClick={promptInstall}
                  className="ios-orb-fab min-h-[44px] px-3.5 rounded-2xl flex items-center justify-center gap-2 text-xs font-bold cursor-pointer touch-manipulation"
                >
                  <Smartphone className="w-4 h-4 shrink-0" />
                  <span>
                    {canInstallAndroid
                      ? messages.pwa.installAndroid
                      : locale === 'bn'
                        ? 'মোবাইল অ্যাপ ইনস্টল'
                        : 'Install Ventures App'}
                  </span>
                </motion.button>
                <motion.button
                  type="button"
                  whileHover={{ y: -2, scale: 1.015 }}
                  whileTap={{ scale: 0.93 }}
                  transition={IOS_SPRING}
                  onClick={() => setIosGuideOpen(true)}
                  className="bg-white/10 hover:bg-white/15 border border-white/15 crystal-sheen min-h-[44px] px-3.5 rounded-2xl flex items-center gap-2 text-xs font-medium text-left text-white cursor-pointer touch-manipulation"
                >
                  <Smartphone className="w-4 h-4 shrink-0" />
                  <span>iPhone Safari Add to Home Screen</span>
                </motion.button>
                <Link href="/admin/login" prefetch>
                  <motion.span
                    whileHover={{ x: 4 }}
                    whileTap={{ scale: 0.94 }}
                    transition={IOS_SPRING}
                    className="inline-flex items-center gap-1.5 text-xs text-white/65 hover:text-white pt-1 touch-manipulation"
                  >
                    <span>Admin Sign In Portal</span>
                    <ArrowUpRight className="w-3.5 h-3.5" />
                  </motion.span>
                </Link>
              </div>
            </div>
          </div>

          <div className="relative z-10 mt-8 pt-5 border-t border-white/12 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 text-xs text-white/55">
            <span>© {new Date().getFullYear()} {brandName}. All rights reserved.</span>
            <span>Dark iOS Crystal Architecture • Zero Customer Login Required</span>
          </div>
        </div>
      </div>
    </footer>
  );
}
