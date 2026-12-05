'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Activity,
  BarChart3,
  Bell,
  CalendarClock,
  Car,
  ChevronLeft,
  ChevronRight,
  CreditCard,
  ExternalLink,
  FileCode2,
  LayoutDashboard,
  LogOut,
  Menu,
  Moon,
  Plus,
  Receipt,
  Settings,
  Shield,
  ShieldAlert,
  Sun,
  Users,
  Wrench,
  X,
} from 'lucide-react';
import { useApp } from '@/components/providers/AppProvider';
import { ShrabonLogo } from '@/components/navigation/ShrabonLogo';
import type { AdminUserSession } from '@/types';

const ADMIN_NAV = [
  { href: '/admin', label: 'Overview', icon: LayoutDashboard },
  { href: '/admin/bookings', label: 'Bookings', icon: CalendarClock },
  { href: '/admin/availability', label: 'Availability', icon: Shield },
  { href: '/admin/cars', label: 'Vehicles', icon: Car },
  { href: '/admin/customers', label: 'Customers', icon: Users },
  { href: '/admin/payments', label: 'Payments', icon: CreditCard },
  { href: '/admin/expenses', label: 'Expenses', icon: Receipt },
  { href: '/admin/maintenance', label: 'Maintenance', icon: Wrench },
  { href: '/admin/notifications', label: 'Push Alerts', icon: Bell },
  { href: '/admin/reports', label: 'Reports', icon: BarChart3 },
  { href: '/admin/content', label: 'Website CMS', icon: FileCode2 },
  { href: '/admin/settings', label: 'Settings', icon: Settings },
  { href: '/admin/staff', label: 'Staff & Roles', icon: Users },
  { href: '/admin/audit-logs', label: 'Audit Logs', icon: Activity },
];

const QUICK_COMMANDS = [
  { href: '/admin/cars', label: 'Add / Edit Vehicle', icon: Car },
  { href: '/admin/bookings', label: 'Pending Bookings', icon: CalendarClock },
  { href: '/admin/availability', label: 'Block Vehicle / Fleet', icon: ShieldAlert },
  { href: '/admin/payments', label: 'Verify bKash / Nagad / Rocket', icon: CreditCard },
];

export function AdminShell({
  user,
  unreadNotifications = 0,
  children,
}: {
  user: AdminUserSession;
  unreadNotifications?: number;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const { resolvedTheme, setTheme } = useApp();
  const [collapsed, setCollapsed] = useState(true);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [fabOpen, setFabOpen] = useState(false);
  const [pendingHref, setPendingHref] = useState<string | null>(null);

  useEffect(() => {
    setPendingHref(null);
  }, [pathname]);

  useEffect(() => {
    ADMIN_NAV.slice(0, 8).forEach((item) => router.prefetch(item.href));
  }, [router]);

  const handleLogout = async () => {
    await fetch('/api/admin/auth/logout', { method: 'POST' });
    router.push('/admin/login');
    router.refresh();
  };

  const desktopBottomTabs = [
    { href: '/admin', label: 'Overview' },
    { href: '/admin/bookings', label: 'Activity' },
    { href: '/admin/availability', label: 'Schedule' },
    { href: '/admin/cars', label: 'Fleet' },
    { href: '/admin/payments', label: 'Payments' },
    { href: '/admin/reports', label: 'Reports' },
  ];

  const effectivePath = pendingHref ?? pathname;
  const isActive = (href: string) =>
    href === '/admin' ? effectivePath === '/admin' : effectivePath.startsWith(href);

  return (
    <div className="min-h-dvh flex flex-col gap-3 p-2.5 sm:p-4 lg:p-5 pb-28 lg:pb-24">
      {/* Top Floating Tactile Skeuomorphic Command Bar (Matches Reference Dashboard Header) */}
      <motion.header
        initial={{ y: -14, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        transition={{ type: 'spring', stiffness: 320, damping: 26 }}
        className="sticky top-2.5 z-40 safe-top"
      >
        <div className="mx-auto max-w-[1520px] skeuo-bezel rounded-full px-3 sm:px-5 h-14 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <motion.button
              type="button"
              whileTap={{ scale: 0.9 }}
              onClick={() => setMobileMenuOpen((v) => !v)}
              aria-label="Open admin menu"
              className="lg:hidden skeuo-dial w-9 h-9 rounded-full flex items-center justify-center shrink-0 cursor-pointer"
            >
              {mobileMenuOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
            </motion.button>
            <Link href="/admin" className="flex items-center gap-2.5 min-w-0">
              <span className="w-8 h-8 rounded-full bg-white/10 border border-white/25 flex items-center justify-center text-xs font-bold text-white shrink-0">
                {user.full_name.slice(0, 1).toUpperCase()}
              </span>
              <span className="text-xs sm:text-sm font-semibold text-white truncate">
                Welcome, {user.full_name}
              </span>
            </Link>
          </div>

          {/* Center Tactile Status Pill */}
          <div className="hidden md:flex items-center gap-2 px-4 py-1.5 rounded-full bg-black/35 border border-white/12 text-xs text-white/80">
            <span className="w-2.5 h-2.5 rounded-full bg-gradient-to-tr from-sky-400 via-fuchsia-400 to-emerald-400 shadow-[0_0_12px_rgba(96,165,250,0.9)] animate-pulse" />
            <span className="font-medium tracking-wide">Shrabon Motion • Live Fleet Telemetry</span>
          </div>

          {/* Right Metallic Dials */}
          <div className="flex items-center gap-2 shrink-0">
            <motion.button
              type="button"
              whileHover={{ scale: 1.08 }}
              whileTap={{ scale: 0.88, rotate: 90 }}
              onClick={() => setTheme(resolvedTheme === 'dark' ? 'light' : 'dark')}
              aria-label="Toggle dark or light theme"
              className="skeuo-dial w-9 h-9 rounded-full flex items-center justify-center cursor-pointer"
            >
              {resolvedTheme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </motion.button>

            <Link
              href="/admin/notifications"
              className="relative skeuo-dial h-9 px-3 rounded-full flex items-center gap-1.5 text-xs font-bold hover:-translate-y-0.5 active:scale-95 transition-transform"
            >
              <Bell className="w-3.5 h-3.5" />
              {unreadNotifications > 0 ? (
                <span className="px-1.5 py-0.5 rounded-full bg-black text-white text-[10px] font-bold">
                  {unreadNotifications}
                </span>
              ) : null}
            </Link>

            <Link
              href="/"
              className="hidden sm:inline-flex min-h-[36px] px-3 rounded-full bg-white/10 hover:bg-white/15 border border-white/20 text-white items-center gap-1.5 text-xs font-medium transition-transform active:scale-95"
            >
              <span>Public Site</span>
              <ExternalLink className="w-3 h-3" />
            </Link>
          </div>
        </div>

        {/* Mobile Drawer */}
        <AnimatePresence>
          {mobileMenuOpen ? (
            <motion.div
              initial={{ opacity: 0, y: -12, scale: 0.97 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -10, scale: 0.97 }}
              transition={{ type: 'spring', stiffness: 360, damping: 26 }}
              className="lg:hidden mt-2 glass-modal rounded-3xl p-3 max-h-[68dvh] overflow-y-auto space-y-1"
            >
              {ADMIN_NAV.map((item) => {
                const Icon = item.icon;
                const active = isActive(item.href);
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={() => setMobileMenuOpen(false)}
                    className={`min-h-[44px] px-3.5 rounded-xl flex items-center gap-3 text-sm font-medium transition-colors ${
                      active ? 'glass-surface-elevated font-semibold' : 'glass-interactive'
                    }`}
                  >
                    <Icon className="w-4 h-4" />
                    <span>{item.label}</span>
                  </Link>
                );
              })}
              <button
                type="button"
                onClick={handleLogout}
                className="glass-interactive w-full min-h-[44px] px-3.5 rounded-xl flex items-center gap-3 text-sm font-medium text-[var(--status-danger-text)] cursor-pointer"
              >
                <LogOut className="w-4 h-4" />
                <span>Sign Out ({user.email})</span>
              </button>
            </motion.div>
          ) : null}
        </AnimatePresence>
      </motion.header>

      {/* Center Stage: Floating Left Vertical Hardware Pill Rail + Recessed Dashboard Frame */}
      <div className="mx-auto w-full max-w-[1520px] flex-1 flex items-start gap-4">
        {/* Desktop Floating Vertical Hardware Pill Dock (Matches Left Vertical Capsule in Reference) */}
        <motion.aside
          initial={{ x: -16, opacity: 0 }}
          animate={{ x: 0, opacity: 1 }}
          transition={{ type: 'spring', stiffness: 300, damping: 26 }}
          className={`hidden lg:flex flex-col shrink-0 sticky top-20 transition-all duration-300 ${
            collapsed ? 'w-[74px]' : 'w-[244px]'
          }`}
        >
          <div className="skeuo-bezel rounded-[34px] p-2.5 flex flex-col justify-between gap-3 max-h-[calc(100dvh-10rem)] overflow-y-auto">
            <div className="space-y-2.5">
              <div className={`flex items-center ${collapsed ? 'justify-center' : 'justify-between px-1.5'} gap-2`}>
                {!collapsed ? (
                  <Link href="/admin" className="min-w-0">
                    <ShrabonLogo brandName="Shrabon" />
                  </Link>
                ) : null}
                <motion.button
                  type="button"
                  whileHover={{ scale: 1.08 }}
                  whileTap={{ scale: 0.88 }}
                  onClick={() => setCollapsed((c) => !c)}
                  aria-label="Toggle sidebar dock width"
                  className="skeuo-dial w-9 h-9 rounded-full flex items-center justify-center shrink-0 cursor-pointer"
                >
                  {collapsed ? <ChevronRight className="w-4 h-4" /> : <ChevronLeft className="w-4 h-4" />}
                </motion.button>
              </div>

              <nav className="space-y-1">
                {ADMIN_NAV.map((item) => {
                  const Icon = item.icon;
                  const active = isActive(item.href);
                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      prefetch
                      onPointerDown={() => setPendingHref(item.href)}
                      onClick={() => setPendingHref(item.href)}
                      title={item.label}
                      className={`relative min-h-[42px] px-3 rounded-full flex items-center ${
                        collapsed ? 'justify-center' : 'justify-between'
                      } gap-2.5 text-xs font-medium transition-transform active:scale-95 touch-manipulation`}
                    >
                      {active ? (
                        <motion.span
                          layoutId="admin-rail-pill"
                          transition={{ type: 'spring', stiffness: 680, damping: 32, mass: 0.42 }}
                          className="skeuo-dial absolute inset-0.5 rounded-full"
                        />
                      ) : null}
                      <span
                        className={`relative z-10 flex items-center gap-2.5 min-w-0 ${
                          active ? 'text-[#0a0a0d] font-bold' : 'text-white/75 hover:text-white'
                        }`}
                      >
                        <Icon className="w-4 h-4 shrink-0" />
                        {!collapsed ? <span className="truncate">{item.label}</span> : null}
                      </span>
                      {!collapsed && item.href === '/admin/notifications' && unreadNotifications > 0 ? (
                        <span className="relative z-10 px-1.5 py-0.5 text-[10px] font-bold rounded-full bg-emerald-400 text-black">
                          {unreadNotifications}
                        </span>
                      ) : null}
                    </Link>
                  );
                })}
              </nav>
            </div>

            <div className="pt-2 border-t border-white/10">
              <motion.button
                type="button"
                whileTap={{ scale: 0.92 }}
                onClick={handleLogout}
                title="Sign Out"
                className="w-full min-h-[40px] px-3 rounded-full bg-white/10 hover:bg-red-500/25 border border-white/15 text-white flex items-center justify-center gap-2 text-xs font-medium cursor-pointer"
              >
                <LogOut className="w-4 h-4 shrink-0" />
                {!collapsed ? <span>Sign Out</span> : null}
              </motion.button>
            </div>
          </div>
        </motion.aside>

        {/* Machined Recessed Main Dashboard Board */}
        <motion.main
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.35 }}
          className="flex-1 min-w-0 skeuo-recessed rounded-[28px] sm:rounded-[34px] p-4 sm:p-6 lg:p-8"
        >
          {children}
        </motion.main>
      </div>

      {/* Quick Action Command Popover (Shared by Desktop Bottom '+' & Mobile Center FAB) */}
      <AnimatePresence>
        {fabOpen ? (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setFabOpen(false)}
              className="fixed inset-0 z-40 bg-black/55"
            />
            <motion.div
              initial={{ opacity: 0, y: 20, scale: 0.92 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 18, scale: 0.92 }}
              transition={{ type: 'spring', stiffness: 400, damping: 26 }}
              className="fixed bottom-24 left-1/2 -translate-x-1/2 z-50 w-[min(92vw,420px)] glass-modal rounded-3xl p-3.5 grid grid-cols-1 sm:grid-cols-2 gap-2.5"
            >
              <div className="glass-highlight-overlay" />
              {QUICK_COMMANDS.map((cmd, idx) => {
                const Icon = cmd.icon;
                return (
                  <motion.div
                    key={cmd.href}
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: idx * 0.04 }}
                  >
                    <Link
                      href={cmd.href}
                      onClick={() => setFabOpen(false)}
                      className="relative z-10 glass-interactive crystal-sheen rounded-2xl p-3 flex items-center gap-2.5 min-h-[48px] active:scale-95 transition-transform"
                    >
                      <span className="skeuo-dial w-8 h-8 rounded-full flex items-center justify-center shrink-0">
                        <Icon className="w-4 h-4" />
                      </span>
                      <span className="text-xs font-semibold">{cmd.label}</span>
                    </Link>
                  </motion.div>
                );
              })}
            </motion.div>
          </>
        ) : null}
      </AnimatePresence>

      {/* Desktop Bottom Floating Skeuomorphic Pill Dock (Matches Bottom Bar in Reference!) */}
      <nav
        aria-label="Desktop Admin Command Dock"
        className="hidden lg:flex fixed bottom-3 left-1/2 -translate-x-1/2 z-40"
      >
        <div className="skeuo-bezel rounded-full px-2.5 py-1.5 flex items-center gap-1.5">
          {desktopBottomTabs.map((tab) => {
            const active = isActive(tab.href);
            return (
              <Link
                key={tab.href}
                href={tab.href}
                prefetch
                onPointerDown={() => setPendingHref(tab.href)}
                onClick={() => setPendingHref(tab.href)}
                className={`relative px-4 py-2 rounded-full text-xs font-medium transition-transform active:scale-95 touch-manipulation ${
                  active ? 'text-[#0a0a0d] font-bold' : 'text-white/75 hover:text-white'
                }`}
              >
                {active ? (
                  <motion.span
                    layoutId="admin-bottom-pill"
                    transition={{ type: 'spring', stiffness: 700, damping: 32, mass: 0.42 }}
                    className="skeuo-dial absolute inset-0 rounded-full"
                  />
                ) : null}
                <span className="relative z-10">{tab.label}</span>
              </Link>
            );
          })}
          <motion.button
            type="button"
            whileHover={{ scale: 1.1, rotate: 90 }}
            whileTap={{ scale: 0.88 }}
            transition={{ type: 'spring', stiffness: 450, damping: 22 }}
            onClick={() => setFabOpen((o) => !o)}
            aria-label="Quick Admin Actions"
            className="skeuo-dial fab-halo w-9 h-9 rounded-full flex items-center justify-center ml-1 cursor-pointer"
          >
            <motion.span animate={{ rotate: fabOpen ? 45 : 0 }}>
              <Plus className="w-4 h-4 stroke-[2.5]" />
            </motion.span>
          </motion.button>
        </div>
      </nav>

      {/* Mobile Bottom Navigation Bar with BOLD Action-Focused Center FAB */}
      <nav
        aria-label="Mobile Admin Navigation"
        className="lg:hidden fixed bottom-2.5 left-3 right-3 z-50 safe-bottom pointer-events-none"
      >
        <div className="mx-auto max-w-md skeuo-bezel rounded-[26px] grid grid-cols-5 items-center px-1.5 py-1.5 pointer-events-auto">
          {[
            { href: '/admin', label: 'Home', icon: LayoutDashboard },
            { href: '/admin/bookings', label: 'Bookings', icon: CalendarClock },
          ].map((item) => {
            const Icon = item.icon;
            const active = isActive(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                prefetch
                onPointerDown={() => {
                  setPendingHref(item.href);
                  setFabOpen(false);
                }}
                onClick={() => {
                  setPendingHref(item.href);
                  setFabOpen(false);
                }}
                className="relative min-h-[50px] rounded-2xl flex flex-col items-center justify-center gap-0.5 text-[10px] font-medium touch-manipulation"
              >
                {active ? (
                  <motion.span
                    layoutId="admin-mobile-pill"
                    transition={{ type: 'spring', stiffness: 720, damping: 32, mass: 0.42 }}
                    className="absolute inset-1 rounded-xl bg-white/15 border border-white/25"
                  />
                ) : null}
                <motion.div
                  animate={active ? { y: -2, scale: 1.15 } : { y: 0, scale: 1 }}
                  whileTap={{ scale: 0.78 }}
                  transition={{ type: 'spring', stiffness: 720, damping: 32, mass: 0.42 }}
                  className="relative z-10"
                >
                  <Icon className={`w-4 h-4 transition-colors duration-100 ${active ? 'text-white' : 'text-[var(--skeuo-bezel-muted)]'}`} />
                </motion.div>
                <span className={`relative z-10 ${active ? 'text-white font-semibold' : 'text-[var(--skeuo-bezel-muted)]'}`}>
                  {item.label}
                </span>
              </Link>
            );
          })}

          {/* BOLD Action-Focused Center Admin FAB */}
          <div className="relative flex items-center justify-center -mt-7">
            <motion.button
              type="button"
              whileHover={{ scale: 1.07, y: -2 }}
              whileTap={{ scale: 0.85 }}
              transition={{ type: 'spring', stiffness: 460, damping: 22 }}
              onClick={() => setFabOpen((o) => !o)}
              aria-label="Quick Admin Command Menu"
              aria-expanded={fabOpen}
              className="skeuo-dial fab-halo w-[60px] h-[60px] rounded-full flex flex-col items-center justify-center border-2 border-white/80 cursor-pointer"
            >
              <motion.span animate={{ rotate: fabOpen ? 135 : 0 }} transition={{ type: 'spring', stiffness: 420, damping: 24 }}>
                <Plus className="w-6 h-6 stroke-[2.6]" />
              </motion.span>
              <span className="text-[8px] font-extrabold uppercase tracking-wider leading-none">
                {fabOpen ? 'Close' : 'Action'}
              </span>
            </motion.button>
          </div>

          {[
            { href: '/admin/cars', label: 'Fleet', icon: Car },
            { href: '/admin/payments', label: 'Payments', icon: CreditCard },
          ].map((item) => {
            const Icon = item.icon;
            const active = isActive(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                prefetch
                onPointerDown={() => {
                  setPendingHref(item.href);
                  setFabOpen(false);
                }}
                onClick={() => {
                  setPendingHref(item.href);
                  setFabOpen(false);
                }}
                className="relative min-h-[50px] rounded-2xl flex flex-col items-center justify-center gap-0.5 text-[10px] font-medium touch-manipulation"
              >
                {active ? (
                  <motion.span
                    layoutId="admin-mobile-pill"
                    transition={{ type: 'spring', stiffness: 720, damping: 32, mass: 0.42 }}
                    className="absolute inset-1 rounded-xl bg-white/15 border border-white/25"
                  />
                ) : null}
                <motion.div
                  animate={active ? { y: -2, scale: 1.15 } : { y: 0, scale: 1 }}
                  whileTap={{ scale: 0.78 }}
                  transition={{ type: 'spring', stiffness: 720, damping: 32, mass: 0.42 }}
                  className="relative z-10"
                >
                  <Icon className={`w-4 h-4 transition-colors duration-100 ${active ? 'text-white' : 'text-[var(--skeuo-bezel-muted)]'}`} />
                </motion.div>
                <span className={`relative z-10 ${active ? 'text-white font-semibold' : 'text-[var(--skeuo-bezel-muted)]'}`}>
                  {item.label}
                </span>
              </Link>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
