import React from 'react';
import { redirect } from 'next/navigation';
import { getAdminSession } from '@/lib/auth/admin-session';
import { hasPermission } from '@/lib/security/permissions';
import styles from '../workspace.module.css';
import Link from 'next/link';
import {
  AlertTriangle,
  ArrowUpRight,
  CalendarClock,
  Car,
  CheckCircle2,
  CreditCard,
  ShieldAlert,
  ShieldCheck,
  Wrench,
} from 'lucide-react';
import { getAdminDashboardAnalytics } from '@/modules/reports/service';
import { CrystalBadge, CrystalCard } from '@/components/glass/CrystalCard';
import {
  BkashLogo,
  NagadLogo,
  RocketLogo,
} from '@/components/payments/PaymentMethodIcons';
import { VehicleRevenueChart } from '@/components/admin/DashboardCharts';

export const dynamic = 'force-dynamic';

export default async function AdminDashboardPage() {
  const session = await getAdminSession();
  if (!session) redirect('/admin/login');
  if (!hasPermission(session, 'reports.read')) {
    return (
      <section className={styles.masthead}>
        <h1>Admin workspace</h1>
        <p>Open a section from the navigation to start your shift.</p>
      </section>
    );
  }
  const data = await getAdminDashboardAnalytics(session);

  const kpiCards = [
    { label: 'Total Vehicles', numericValue: data.fleetCounts.total },
    { label: 'Available Now', numericValue: data.fleetCounts.availableNow },
    {
      label: 'Currently Rented',
      numericValue: data.fleetCounts.currentlyRented,
    },
    {
      label: 'Temp. Unavailable',
      numericValue: data.fleetCounts.temporarilyUnavailable,
    },
    { label: 'Maintenance', numericValue: data.fleetCounts.maintenance },
    { label: 'Pending Requests', numericValue: data.kpis.pendingRequests },
    { label: 'Confirmed Bookings', numericValue: data.kpis.confirmedBookings },
    { label: 'Active Rentals', numericValue: data.kpis.activeRentals },
    {
      label: 'Total Revenue',
      numericValue: data.kpis.totalRevenueBdt,
      prefix: '৳',
    },
    {
      label: 'Outstanding',
      numericValue: data.kpis.outstandingPaymentsBdt,
      prefix: '৳',
    },
    {
      label: 'Expenses',
      numericValue: data.kpis.totalExpensesBdt,
      prefix: '৳',
    },
    { label: 'Net Profit', numericValue: data.kpis.netProfitBdt, prefix: '৳' },
  ];

  const utilizationPct =
    data.fleetCounts.total > 0
      ? Math.round(
          ((data.fleetCounts.currentlyRented + data.fleetCounts.pendingHold) /
            data.fleetCounts.total) *
            100,
        )
      : 0;

  return (
    <div className="space-y-6 pb-8">
      {/* Header + Quick Actions */}
      <div className={styles.masthead}>
        <div>
          <time className={styles.dateline} dateTime={new Date().toISOString()}>
            {new Intl.DateTimeFormat('en-GB', {
              weekday: 'long',
              day: 'numeric',
              month: 'long',
              timeZone: 'Asia/Dhaka',
            }).format(new Date())}{' '}
            · Dhaka
          </time>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">
            Fleet overview
          </h1>
          <p className="text-xs sm:text-sm text-[var(--text-secondary)]">
            Reservations, fleet availability and rental income.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {hasPermission(session, 'bookings.read') && (
            <Link
              href="/admin/bookings"
              className="min-h-[44px] border border-white/40 bg-black/40 text-white px-3.5 rounded-xl inline-flex items-center gap-1.5 text-xs font-medium"
            >
              <CalendarClock className="w-4 h-4" />
              <span>Review Pending ({data.kpis.pendingRequests})</span>
            </Link>
          )}
          {hasPermission(session, 'availability.manage') && (
            <Link
              href="/admin/availability"
              className="min-h-[44px] border border-white/40 bg-black/40 text-white px-3.5 rounded-xl inline-flex items-center gap-1.5 text-xs font-medium"
            >
              <ShieldAlert className="w-4 h-4" />
              <span>Block Vehicle / Fleet</span>
            </Link>
          )}
          {hasPermission(session, 'vehicles.write') && (
            <Link
              href="/admin/cars"
              style={{
                backgroundColor: 'var(--cta-primary-bg)',
                color: 'var(--cta-primary-text)',
              }}
              className="min-h-[44px] px-3.5 rounded-xl inline-flex items-center gap-1.5 text-xs font-semibold"
            >
              <Car className="w-4 h-4" />
              <span>Manage Fleet</span>
            </Link>
          )}
        </div>
      </div>

      <div className={styles.kpiGroups}>
        {[
          { title: 'Fleet status', cards: kpiCards.slice(0, 5) },
          { title: 'Reservations', cards: kpiCards.slice(5, 8) },
          { title: 'Financial position', cards: kpiCards.slice(8) },
        ].map(({ title, cards }) => (
          <section className={styles.kpiGroup} key={title}>
            <h2>{title}</h2>
            <dl>
              {cards.map((card) => (
                <div key={card.label}>
                  <dt>{card.label}</dt>
                  <dd>
                    {card.prefix}
                    {Number(card.numericValue).toLocaleString('en-BD')}
                  </dd>
                </div>
              ))}
            </dl>
          </section>
        ))}
      </div>

      {/* Charts & Utilization */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <CrystalCard elevated className="lg:col-span-8 p-5 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-base font-semibold">
              Vehicle Revenue vs Operating Expenses
            </h2>
            <Link
              href="/admin/reports"
              className="text-xs text-[var(--text-secondary)] hover:underline inline-flex items-center gap-1"
            >
              <span>Full Reports</span>
              <ArrowUpRight className="w-3.5 h-3.5" />
            </Link>
          </div>
          <VehicleRevenueChart data={data.vehicleBreakdown} />
        </CrystalCard>

        <CrystalCard
          elevated
          className="lg:col-span-4 p-5 space-y-4 flex flex-col justify-between"
        >
          <div className="space-y-3">
            <h2 className="text-base font-semibold">Live Fleet Utilization</h2>
            <div className="text-4xl font-bold tracking-tight">
              {utilizationPct}%
            </div>
            <p className="text-xs text-[var(--text-secondary)]">
              Active rentals + active guest holds across{' '}
              {data.fleetCounts.total} operational vehicles.
            </p>
            <div className="w-full h-2.5 rounded-full glass-surface overflow-hidden">
              <div
                className="h-full bg-[var(--cta-primary-bg)]"
                style={{ width: `${utilizationPct}%` }}
              />
            </div>
          </div>

          <div className="pt-4 border-t border-[var(--glass-border-subtle)] space-y-2 text-xs">
            <div className="flex justify-between">
              <span className="text-[var(--text-secondary)]">
                Security Deposits Held
              </span>
              <span className="font-semibold">
                ৳{data.kpis.heldDepositsBdt.toLocaleString()}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-[var(--text-secondary)]">
                Maintenance Spend
              </span>
              <span className="font-semibold">
                ৳{data.kpis.maintenanceCostBdt.toLocaleString()}
              </span>
            </div>
          </div>
        </CrystalCard>
      </div>

      {/* Operational Feeds: Pickups, Returns, Overdue, Recent Audit */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        {hasPermission(session, 'bookings.read') && (
          <CrystalCard className="p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-semibold flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4" />
                <span>Upcoming Pickups &amp; Returns</span>
              </h2>
              <Link href="/admin/bookings" className="text-xs underline">
                View All
              </Link>
            </div>

            {data.overdueReturns.length > 0 ? (
              <div
                style={{
                  backgroundColor: 'var(--status-danger-bg)',
                  borderColor: 'var(--status-danger-border)',
                  color: 'var(--status-danger-text)',
                }}
                className="rounded-xl border p-3 text-xs space-y-1"
              >
                <div className="font-semibold flex items-center gap-1.5">
                  <AlertTriangle className="w-4 h-4" />
                  <span>{data.overdueReturns.length} Overdue Return(s)</span>
                </div>
                {(
                  data.overdueReturns as Array<{
                    id: string;
                    booking_code: string;
                    vehicle_name_en: string;
                  }>
                ).map((o) => (
                  <div key={o.id}>
                    {o.booking_code} — {o.vehicle_name_en}
                  </div>
                ))}
              </div>
            ) : null}

            <div className="space-y-2">
              {(
                data.upcomingPickups as Array<{
                  id: string;
                  booking_code: string;
                  customer_name: string;
                  pickup_datetime: string;
                  vehicle_name_en: string;
                }>
              ).length === 0 ? (
                <p className="text-xs text-[var(--text-muted)]">
                  No confirmed upcoming pickups scheduled yet.
                </p>
              ) : (
                (
                  data.upcomingPickups as Array<{
                    id: string;
                    booking_code: string;
                    customer_name: string;
                    pickup_datetime: string;
                    vehicle_name_en: string;
                  }>
                ).map((p) => (
                  <div
                    key={p.id}
                    className="glass-surface rounded-xl px-3.5 py-2.5 flex items-center justify-between text-xs"
                  >
                    <div>
                      <div className="font-semibold">
                        {p.booking_code} • {p.vehicle_name_en}
                      </div>
                      <div className="text-[var(--text-muted)]">
                        {p.customer_name}
                      </div>
                    </div>
                    <CrystalBadge tone="info">
                      {new Date(p.pickup_datetime).toLocaleDateString()}
                    </CrystalBadge>
                  </div>
                ))
              )}
            </div>
          </CrystalCard>
        )}

        {hasPermission(session, 'audit.read') && (
          <CrystalCard className="p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-semibold flex items-center gap-2">
                <Wrench className="w-4 h-4" />
                <span>Recent System Audit Activity</span>
              </h2>
              <Link href="/admin/audit-logs" className="text-xs underline">
                Audit Log
              </Link>
            </div>
            <div className="space-y-2">
              {(
                data.recentActivity as Array<{
                  id: string;
                  action: string;
                  actor_type: string;
                  entity_type: string;
                  created_at: string;
                }>
              ).map((a) => (
                <div
                  key={a.id}
                  className="glass-surface rounded-xl px-3.5 py-2.5 flex items-center justify-between gap-2 text-xs"
                >
                  <div className="min-w-0">
                    <div className="font-mono font-semibold truncate">
                      {a.action}
                    </div>
                    <div className="text-[var(--text-muted)] truncate">
                      {a.actor_type} • {a.entity_type}
                    </div>
                  </div>
                  <span className="text-[11px] text-[var(--text-muted)] shrink-0">
                    {new Date(a.created_at).toLocaleTimeString()}
                  </span>
                </div>
              ))}
            </div>
          </CrystalCard>
        )}
      </div>

      {/* Quick Nav Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        {hasPermission(session, 'staff.manage') && (
          <Link
            href="/admin/staff"
            className="glass-interactive crystal-sheen rounded-2xl p-4 flex items-center justify-between gap-2 active:scale-[0.98] transition-transform"
          >
            <span className="flex items-center gap-2.5 text-sm font-semibold">
              <ShieldCheck className="w-4 h-4 shrink-0 text-[var(--status-success-text)]" />
              <span>Transfer / Share Super Gmail</span>
            </span>
            <ArrowUpRight className="w-4 h-4 shrink-0" />
          </Link>
        )}
        {hasPermission(session, 'payments.write') && (
          <Link
            href="/admin/payments"
            className="glass-interactive crystal-sheen rounded-2xl p-4 flex items-center justify-between gap-2 active:scale-[0.98] transition-transform"
          >
            <div className="space-y-1.5 min-w-0">
              <span className="flex items-center gap-2 text-sm font-semibold">
                <CreditCard className="w-4 h-4 shrink-0" />
                <span className="truncate">
                  Verify &amp; Record MFS Payments
                </span>
              </span>
              <div className="flex flex-wrap items-center gap-1">
                <BkashLogo className="h-5 px-1.5" />
                <NagadLogo className="h-5 px-1.5" />
                <RocketLogo className="h-5 px-1.5" />
              </div>
            </div>
            <ArrowUpRight className="w-4 h-4 shrink-0" />
          </Link>
        )}
        <Link
          href="/admin/notifications"
          className="glass-interactive rounded-2xl p-4 flex items-center justify-between"
        >
          <span className="flex items-center gap-2.5 text-sm font-medium">
            <ShieldAlert className="w-4 h-4" />
            <span>Enable Phone Push Notifications</span>
          </span>
          <ArrowUpRight className="w-4 h-4" />
        </Link>
        {hasPermission(session, 'cms.write') && (
          <Link
            href="/admin/content"
            className="glass-interactive rounded-2xl p-4 flex items-center justify-between"
          >
            <span className="flex items-center gap-2.5 text-sm font-medium">
              <Car className="w-4 h-4" />
              <span>Edit Bilingual Website CMS</span>
            </span>
            <ArrowUpRight className="w-4 h-4" />
          </Link>
        )}
      </div>
    </div>
  );
}
