import type { AdminUserSession } from '@/types';
import { hasPermission } from '@/lib/security/permissions';
import { dbQuery } from '@/lib/db/postgres';
import { listVehicles } from '@/modules/cars/service';
import { releaseExpiredPendingHolds } from '@/modules/availability/service';

export async function getAdminDashboardAnalytics(session: Pick<AdminUserSession, 'role_slug' | 'permissions'>, dateFrom?: string, dateTo?: string) {
  if (!hasPermission(session, 'reports.read')) throw new Error('FORBIDDEN');
  const canReadBookings = hasPermission(session, 'bookings.read');
  const canReadAudit = hasPermission(session, 'audit.read');
  await releaseExpiredPendingHolds();
  const vehicles = await listVehicles({ includeArchived: false });

  const fleetCounts = {
    total: vehicles.length,
    availableNow: vehicles.filter((v) => v.effective_status === 'available').length,
    currentlyRented: vehicles.filter((v) => v.effective_status === 'rented').length,
    temporarilyUnavailable: vehicles.filter((v) => v.effective_status === 'temporarily_unavailable').length,
    maintenance: vehicles.filter((v) => v.effective_status === 'maintenance').length,
    pendingHold: vehicles.filter((v) => v.effective_status === 'pending_hold').length,
  };

  const fromIso = dateFrom ? new Date(dateFrom).toISOString() : '2000-01-01T00:00:00.000Z';
  const toIso = dateTo ? new Date(dateTo).toISOString() : '2100-01-01T00:00:00.000Z';

  const [bookingStats, revenueStats, expenseStats, vehicleProfits, upcomingPickups, upcomingReturns, overdueReturns, recentAudit] =
    await Promise.all([
      dbQuery<{
        pending_count: number;
        confirmed_count: number;
        active_count: number;
        completed_count: number;
        cancelled_count: number;
        outstanding_bdt: string;
      }>(
        `SELECT
           COALESCE(SUM(CASE WHEN status IN ('pending', 'under_review') THEN 1 ELSE 0 END), 0) AS pending_count,
           COALESCE(SUM(CASE WHEN status IN ('approved', 'confirmed') THEN 1 ELSE 0 END), 0) AS confirmed_count,
           COALESCE(SUM(CASE WHEN status = 'active' THEN 1 ELSE 0 END), 0) AS active_count,
           COALESCE(SUM(CASE WHEN status = 'completed' THEN 1 ELSE 0 END), 0) AS completed_count,
           COALESCE(SUM(CASE WHEN status IN ('cancelled', 'rejected') THEN 1 ELSE 0 END), 0) AS cancelled_count,
           COALESCE(SUM(CASE WHEN status IN ('approved','confirmed','active','completed')
             THEN CASE WHEN final_total_bdt - paid_rental_bdt > 0 THEN final_total_bdt - paid_rental_bdt ELSE 0 END ELSE 0 END), 0) AS outstanding_bdt
         FROM bookings
         WHERE created_at BETWEEN $1::timestamptz AND $2::timestamptz`,
        [fromIso, toIso]
      ),
      // Security deposits are NEVER counted as rental revenue
      dbQuery<{ total_revenue: string; held_deposits: string }>(
        `SELECT
           COALESCE(SUM(CASE WHEN payment_category <> 'security_deposit' AND status = 'completed' THEN amount_bdt ELSE 0 END), 0) AS total_revenue,
           COALESCE(SUM(CASE WHEN payment_category = 'security_deposit' AND status = 'completed' THEN amount_bdt ELSE 0 END), 0) AS held_deposits
         FROM payments
         WHERE paid_at BETWEEN $1::timestamptz AND $2::timestamptz`,
        [fromIso, toIso]
      ),
      dbQuery<{ total_expenses: string; maintenance_expenses: string }>(
        `SELECT
           COALESCE(SUM(amount_bdt), 0) AS total_expenses,
           COALESCE(SUM(CASE WHEN category IN ('repairs','servicing') THEN amount_bdt ELSE 0 END), 0) AS maintenance_expenses
         FROM expenses
         WHERE expense_date BETWEEN $1::date AND $2::date`,
        [fromIso.slice(0, 10), toIso.slice(0, 10)]
      ),
      dbQuery<{
        vehicle_id: string;
        name_en: string;
        booking_count: number;
        revenue_bdt: string;
        expense_bdt: string;
      }>(
        `SELECT
           v.id AS vehicle_id,
           v.name_en,
           COUNT(DISTINCT CASE WHEN b.status IN ('confirmed','active','completed') THEN b.id END) AS booking_count,
           COALESCE((
             SELECT SUM(p.amount_bdt) FROM payments p
             JOIN bookings pb ON pb.id = p.booking_id
             WHERE pb.vehicle_id = v.id AND p.payment_category <> 'security_deposit' AND p.status = 'completed'
           ), 0) AS revenue_bdt,
           COALESCE((
             SELECT SUM(e.amount_bdt) FROM expenses e WHERE e.vehicle_id = v.id
           ), 0) AS expense_bdt
         FROM vehicles v
         LEFT JOIN bookings b ON b.vehicle_id = v.id
         WHERE v.operational_status <> 'archived'
         GROUP BY v.id, v.name_en
         ORDER BY v.featured_order ASC`
      ),
      canReadBookings ? dbQuery(
        `SELECT b.id, b.booking_code, b.customer_name, b.pickup_datetime, b.pickup_location, v.name_en AS vehicle_name_en
         FROM bookings b JOIN vehicles v ON v.id = b.vehicle_id
         WHERE b.status IN ('approved', 'confirmed') AND b.pickup_datetime >= now()
         ORDER BY b.pickup_datetime ASC LIMIT 8`
      ) : { rows: [] },
      canReadBookings ? dbQuery(
        `SELECT b.id, b.booking_code, b.customer_name, b.return_datetime, v.name_en AS vehicle_name_en
         FROM bookings b JOIN vehicles v ON v.id = b.vehicle_id
         WHERE b.status = 'active' AND b.return_datetime >= now()
         ORDER BY b.return_datetime ASC LIMIT 8`
      ) : { rows: [] },
      canReadBookings ? dbQuery(
        `SELECT b.id, b.booking_code, b.customer_name, b.return_datetime, v.name_en AS vehicle_name_en
         FROM bookings b JOIN vehicles v ON v.id = b.vehicle_id
         WHERE b.status = 'active' AND b.return_datetime < now()
         ORDER BY b.return_datetime ASC`
      ) : { rows: [] },
      canReadAudit ? dbQuery(
        `SELECT id, actor_type, action, entity_type, entity_id, created_at
         FROM audit_logs ORDER BY created_at DESC LIMIT 12`
      ) : { rows: [] },
    ]);

  const totalRevenue = Number(revenueStats.rows[0]?.total_revenue || 0);
  const totalExpenses = Number(expenseStats.rows[0]?.total_expenses || 0);

  return {
    fleetCounts,
    kpis: {
      pendingRequests: bookingStats.rows[0]?.pending_count || 0,
      confirmedBookings: bookingStats.rows[0]?.confirmed_count || 0,
      activeRentals: bookingStats.rows[0]?.active_count || 0,
      completedRentals: bookingStats.rows[0]?.completed_count || 0,
      cancelledBookings: bookingStats.rows[0]?.cancelled_count || 0,
      totalRevenueBdt: totalRevenue,
      heldDepositsBdt: Number(revenueStats.rows[0]?.held_deposits || 0),
      outstandingPaymentsBdt: Number(bookingStats.rows[0]?.outstanding_bdt || 0),
      totalExpensesBdt: totalExpenses,
      maintenanceCostBdt: Number(expenseStats.rows[0]?.maintenance_expenses || 0),
      netProfitBdt: totalRevenue - totalExpenses,
    },
    vehicleBreakdown: vehicleProfits.rows.map((r) => ({
      vehicle_id: r.vehicle_id,
      name_en: r.name_en,
      booking_count: r.booking_count,
      revenue_bdt: Number(r.revenue_bdt),
      expense_bdt: Number(r.expense_bdt),
      net_profit_bdt: Number(r.revenue_bdt) - Number(r.expense_bdt),
    })),
    upcomingPickups: upcomingPickups.rows,
    upcomingReturns: upcomingReturns.rows,
    overdueReturns: overdueReturns.rows,
    recentActivity: recentAudit.rows,
  };
}
