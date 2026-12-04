'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  Activity,
  BarChart3,
  Bell,
  CalendarClock,
  Car,
  ChevronLeft,
  ChevronRight,
  CreditCard,
  FileCode2,
  LayoutDashboard,
  LogOut,
  Menu,
  Moon,
  Receipt,
  Settings,
  Shield,
  Sun,
  Users,
  Wrench,
  X,
} from 'lucide-react';
import { useApp } from '@/components/providers/AppProvider';
import { ShrabonLogo } from '@/components/navigation/ShrabonLogo';
import type { AdminUserSession } from '@/types';

const ADMIN_NAV = [
  { href: '/admin', label: 'Dashboard', icon: LayoutDashboard },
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
  const [collapsed, setCollapsed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const handleLogout = async () => {
    await fetch('/api/admin/auth/logout', { method: 'POST' });
    router.push('/admin/login');
    router.refresh();
  };

  return (
    <div className="min-h-dvh flex flex-col lg:flex-row">
      {/* Desktop Collapsible Pure Glass Sidebar */}
      <aside
        className={`hidden lg:flex flex-col shrink-0 p-3 transition-all duration-200 ${
          collapsed ? 'w-[84px]' : 'w-[264px]'
        }`}
      >
        <div className="glass-surface-strong rounded-2xl flex-1 flex flex-col justify-between p-3 sticky top-3 max-h-[calc(100dvh-1.5rem)] overflow-y-auto">
          <div className="space-y-4">
            <div className="flex items-center justify-between gap-2 px-1">
              <Link href="/admin" className="min-w-0">
                <ShrabonLogo compact={collapsed} brandName="Shrabon Motion" />
              </Link>
              <button
                type="button"
                onClick={() => setCollapsed((c) => !c)}
                aria-label="Toggle sidebar width"
                className="glass-interactive w-9 h-9 rounded-xl flex items-center justify-center shrink-0"
              >
                {collapsed ? <ChevronRight className="w-4 h-4" /> : <ChevronLeft className="w-4 h-4" />}
              </button>
            </div>

            <nav className="space-y-1">
              {ADMIN_NAV.map((item) => {
                const Icon = item.icon;
                const active =
                  item.href === '/admin' ? pathname === '/admin' : pathname.startsWith(item.href);
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    title={item.label}
                    className={`min-h-[42px] px-3 rounded-xl flex items-center justify-between gap-2.5 text-sm transition-colors ${
                      active
                        ? 'glass-surface-elevated font-semibold text-[var(--text-primary)]'
                        : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-white/5'
                    }`}
                  >
                    <span className="flex items-center gap-2.5 min-w-0">
                      <Icon className="w-4 h-4 shrink-0" />
                      {!collapsed ? <span className="truncate">{item.label}</span> : null}
                    </span>
                    {!collapsed && item.href === '/admin/notifications' && unreadNotifications > 0 ? (
                      <span className="px-1.5 py-0.5 text-[10px] font-bold rounded-full bg-white text-black">
                        {unreadNotifications}
                      </span>
                    ) : null}
                  </Link>
                );
              })}
            </nav>
          </div>

          <div className="pt-4 border-t border-[var(--glass-border-subtle)] space-y-2">
            {!collapsed ? (
              <div className="px-2">
                <div className="text-xs font-semibold truncate">{user.full_name}</div>
                <div className="text-[11px] text-[var(--text-muted)] truncate">{user.role_name}</div>
              </div>
            ) : null}
            <button
              type="button"
              onClick={handleLogout}
              className="glass-interactive w-full min-h-[42px] px-3 rounded-xl flex items-center justify-center gap-2 text-xs font-medium"
            >
              <LogOut className="w-4 h-4 shrink-0" />
              {!collapsed ? <span>Sign Out</span> : null}
            </button>
          </div>
        </div>
      </aside>

      {/* Main Content Area + Top Bar */}
      <div className="flex-1 min-w-0 flex flex-col pb-20 lg:pb-6">
        <header className="sticky top-0 z-40 safe-top px-3 sm:px-6 pt-3">
          <div className="glass-surface-strong rounded-2xl px-3.5 sm:px-5 h-14 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5 min-w-0">
              <button
                type="button"
                onClick={() => setMobileMenuOpen((v) => !v)}
                aria-label="Open admin menu"
                className="lg:hidden glass-interactive min-h-[40px] min-w-[40px] rounded-xl flex items-center justify-center"
              >
                {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
              </button>
              <div className="lg:hidden min-w-0">
                <ShrabonLogo compact brandName="Shrabon Motion" />
              </div>
              <span className="text-xs sm:text-sm font-semibold truncate">
                Shrabon Motion • Operations Console
              </span>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setTheme(resolvedTheme === 'dark' ? 'light' : 'dark')}
                aria-label="Toggle dark or light theme"
                className="glass-interactive min-h-[40px] min-w-[40px] rounded-xl flex items-center justify-center"
              >
                {resolvedTheme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
              </button>
              <Link
                href="/admin/notifications"
                className="glass-interactive min-h-[40px] px-3 rounded-xl flex items-center gap-1.5 text-xs font-medium"
              >
                <Bell className="w-4 h-4" />
                {unreadNotifications > 0 ? (
                  <span className="px-1.5 py-0.5 rounded-full bg-white text-black text-[10px] font-bold">
                    {unreadNotifications}
                  </span>
                ) : null}
              </Link>
              <Link
                href="/"
                className="hidden sm:inline-flex glass-interactive min-h-[40px] px-3 rounded-xl items-center text-xs font-medium"
              >
                Public Site ↗
              </Link>
            </div>
          </div>

          {/* Mobile Drawer Menu */}
          {mobileMenuOpen ? (
            <div className="lg:hidden mt-2 glass-modal rounded-2xl p-3 max-h-[70dvh] overflow-y-auto space-y-1">
              {ADMIN_NAV.map((item) => {
                const Icon = item.icon;
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={() => setMobileMenuOpen(false)}
                    className="glass-interactive min-h-[44px] px-3.5 rounded-xl flex items-center gap-3 text-sm font-medium"
                  >
                    <Icon className="w-4 h-4" />
                    <span>{item.label}</span>
                  </Link>
                );
              })}
              <button
                type="button"
                onClick={handleLogout}
                className="glass-interactive w-full min-h-[44px] px-3.5 rounded-xl flex items-center gap-3 text-sm font-medium text-[var(--status-danger-text)]"
              >
                <LogOut className="w-4 h-4" />
                <span>Sign Out ({user.email})</span>
              </button>
            </div>
          ) : null}
        </header>

        <main className="flex-1 min-w-0 px-3 sm:px-6 pt-5">{children}</main>
      </div>

      {/* Mobile Bottom Navigation Bar */}
      <nav
        aria-label="Mobile Admin Navigation"
        className="lg:hidden fixed bottom-0 left-0 right-0 z-40 safe-bottom px-2 pb-2"
      >
        <div className="glass-surface-strong rounded-2xl grid grid-cols-5 p-1">
          {[
            { href: '/admin', label: 'Home', icon: LayoutDashboard },
            { href: '/admin/bookings', label: 'Bookings', icon: CalendarClock },
            { href: '/admin/availability', label: 'Schedule', icon: Shield },
            { href: '/admin/cars', label: 'Fleet', icon: Car },
            { href: '/admin/notifications', label: 'Alerts', icon: Bell },
          ].map((item) => {
            const Icon = item.icon;
            const active =
              item.href === '/admin' ? pathname === '/admin' : pathname.startsWith(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`min-h-[48px] rounded-xl flex flex-col items-center justify-center gap-0.5 text-[10px] font-medium ${
                  active ? 'glass-surface-elevated' : 'text-[var(--text-secondary)]'
                }`}
              >
                <Icon className="w-4 h-4" />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
