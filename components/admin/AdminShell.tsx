'use client';

import React, { useRef, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import styles from '@/app/admin/workspace.module.css';
import { hasPermission } from '@/lib/security/permissions';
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
  {
    href: '/admin/cars',
    label: 'Add / Edit Vehicle',
    icon: Car,
    permission: 'vehicles.write',
  },
  {
    href: '/admin/bookings',
    label: 'Pending Bookings',
    icon: CalendarClock,
    permission: 'bookings.read',
  },
  {
    href: '/admin/availability',
    label: 'Block Vehicle / Fleet',
    permission: 'availability.manage',
    icon: ShieldAlert,
  },
  {
    href: '/admin/payments',
    label: 'Verify bKash / Nagad / Rocket',
    permission: 'payments.write',
    icon: CreditCard,
  },
];

const readPermission: Record<string, string> = {
  bookings: 'bookings.read',
  availability: 'vehicles.read',
  cars: 'vehicles.read',
  customers: 'customers.read',
  payments: 'payments.read',
  expenses: 'reports.read',
  maintenance: 'vehicles.read',
  reports: 'reports.read',
  content: 'cms.write',
  settings: 'settings.write',
  staff: 'staff.manage',
  'audit-logs': 'audit.read',
};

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
  const { resolvedTheme, setTheme, toast } = useApp();
  const [compact, setCompact] = useState(false);
  const [quick, setQuick] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null);
  const canOpen = (href: string) => {
    const permission = readPermission[href.split('/')[2]];
    return !permission || hasPermission(user, permission);
  };
  const nav = ADMIN_NAV.filter((item) => canOpen(item.href));
  const commands = QUICK_COMMANDS.filter(
    (item) => canOpen(item.href) && hasPermission(user, item.permission),
  );
  const title =
    nav.find((item) => item.href === pathname)?.label || 'Workspace';

  function showMenu(quickActions: boolean) {
    setQuick(quickActions);
    dialog.current?.showModal();
  }
  async function logout() {
    try {
      const res = await fetch('/api/admin/auth/logout', { method: 'POST' });
      if (!res.ok) throw new Error();
      window.location.replace('/admin/login');
    } catch {
      toast({ title: 'Sign out failed. Please try again.', variant: 'error' });
    }
  }
  const links = (items: typeof ADMIN_NAV, iconOnly = false) =>
    items.map(({ href, label, icon: Icon }) => (
      <Link
        key={href}
        href={href}
        title={label}
        aria-label={label}
        aria-current={pathname === href ? 'page' : undefined}
        onClick={() => dialog.current?.close()}
      >
        <Icon size={18} aria-hidden="true" />
        {!iconOnly && <span>{label}</span>}
      </Link>
    ));

  return (
    <div className={styles.workspace} data-compact={compact}>
      <aside className={styles.rail}>
        <Link href="/admin" aria-label="Ventures Travel workspace">
          <ShrabonLogo compact={compact} />
        </Link>
        <nav aria-label="Workspace sections">{links(nav, compact)}</nav>
        <button
          onClick={() => setCompact(!compact)}
          aria-label={compact ? 'Expand sidebar' : 'Collapse sidebar'}
        >
          {compact ? (
            <ChevronRight size={18} />
          ) : (
            <>
              <ChevronLeft size={18} /> Collapse
            </>
          )}
        </button>
      </aside>
      <div className={styles.column}>
        <header className={styles.toolbar}>
          <button
            className={styles.mobileMenu}
            onClick={() => showMenu(false)}
            aria-label="Open admin menu"
          >
            <Menu size={20} />
          </button>
          <span className={styles.sectionName}>{title}</span>
          <div className={styles.tools}>
            {commands.length > 0 && (
              <button onClick={() => showMenu(true)} aria-label="Quick actions">
                <Plus size={17} />
                <span>Quick actions</span>
              </button>
            )}
            <button
              onClick={() =>
                setTheme(resolvedTheme === 'dark' ? 'light' : 'dark')
              }
              aria-label="Switch theme"
            >
              {resolvedTheme === 'dark' ? (
                <Sun size={17} />
              ) : (
                <Moon size={17} />
              )}
            </button>
            <Link
              href="/admin/notifications"
              aria-label={`Notifications (${unreadNotifications} unread)`}
            >
              <Bell size={17} />
              {unreadNotifications > 0 && unreadNotifications}
            </Link>
            <Link href="/" aria-label="Public website">
              <ExternalLink size={17} />
            </Link>
            <button onClick={logout} aria-label="Sign out">
              <LogOut size={17} />
            </button>
          </div>
        </header>
        <main className={styles.board}>{children}</main>
      </div>
      <dialog
        ref={dialog}
        className={styles.dialog}
        aria-labelledby="workspace-menu-title"
      >
        <header>
          <h2 id="workspace-menu-title">
            {quick ? 'Quick actions' : user.full_name}
          </h2>
          <button
            aria-label="Close menu"
            onClick={() => dialog.current?.close()}
          >
            <X size={19} />
          </button>
        </header>
        <nav aria-label={quick ? 'Quick actions' : 'Workspace sections'}>
          {links(quick ? commands : nav)}
        </nav>
      </dialog>
    </div>
  );
}
