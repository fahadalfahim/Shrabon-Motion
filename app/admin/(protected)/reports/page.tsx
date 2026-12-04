'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { Download } from 'lucide-react';
import { CrystalCard } from '@/components/glass/CrystalCard';
import { CrystalField, CrystalInput } from '@/components/glass/CrystalInput';
import { VehicleRevenueChart } from '@/components/admin/DashboardCharts';

interface ReportPayload {
  kpis: {
    totalRevenueBdt: number;
    totalExpensesBdt: number;
    netProfitBdt: number;
    outstandingPaymentsBdt: number;
    heldDepositsBdt: number;
    cancelledBookings: number;
    maintenanceCostBdt: number;
  };
  vehicleBreakdown: Array<{
    vehicle_id: string;
    name_en: string;
    booking_count: number;
    revenue_bdt: number;
    expense_bdt: number;
    net_profit_bdt: number;
  }>;
}

export default function AdminReportsPage() {
  const [from, setFrom] = useState('2026-01-01');
  const [to, setTo] = useState('2027-12-31');
  const [report, setReport] = useState<ReportPayload | null>(null);

  const load = useCallback(async () => {
    const res = await fetch(`/api/admin/reports?from=${from}&to=${to}`);
    if (res.ok) {
      setReport((await res.json()) as ReportPayload);
    }
  }, [from, to]);

  useEffect(() => {
    load();
  }, [load]);

  return (
    <div className="space-y-6 pb-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Financial &amp; Fleet Reports</h1>
          <p className="text-xs sm:text-sm text-[var(--text-secondary)]">
            Vehicle-wise revenue, operating costs, net profit, and Excel / PDF exports.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <a
            href={`/api/admin/reports/export?format=xlsx&from=${from}&to=${to}`}
            className="glass-interactive min-h-[42px] px-4 rounded-xl inline-flex items-center gap-2 text-xs font-medium"
          >
            <Download className="w-4 h-4" />
            <span>Export Excel (.xlsx)</span>
          </a>
          <a
            href={`/api/admin/reports/export?format=pdf&from=${from}&to=${to}`}
            style={{
              backgroundColor: 'var(--cta-primary-bg)',
              color: 'var(--cta-primary-text)',
            }}
            className="min-h-[42px] px-4 rounded-xl inline-flex items-center gap-2 text-xs font-semibold"
          >
            <Download className="w-4 h-4" />
            <span>Export PDF</span>
          </a>
        </div>
      </div>

      <CrystalCard elevated className="p-4 grid grid-cols-1 sm:grid-cols-2 gap-3">
        <CrystalField label="From Date">
          <CrystalInput type="date" value={from} onChange={(e) => setFrom(e.target.value)} />
        </CrystalField>
        <CrystalField label="To Date">
          <CrystalInput type="date" value={to} onChange={(e) => setTo(e.target.value)} />
        </CrystalField>
      </CrystalCard>

      {report ? (
        <>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
            {[
              { l: 'Rental Revenue', v: `৳${report.kpis.totalRevenueBdt.toLocaleString()}` },
              { l: 'Expenses', v: `৳${report.kpis.totalExpensesBdt.toLocaleString()}` },
              { l: 'Net Profit', v: `৳${report.kpis.netProfitBdt.toLocaleString()}` },
              { l: 'Outstanding', v: `৳${report.kpis.outstandingPaymentsBdt.toLocaleString()}` },
              { l: 'Deposits Held', v: `৳${report.kpis.heldDepositsBdt.toLocaleString()}` },
              { l: 'Cancelled', v: String(report.kpis.cancelledBookings) },
            ].map((k) => (
              <CrystalCard key={k.l} elevated className="p-4">
                <div className="text-[11px] uppercase text-[var(--text-muted)]">{k.l}</div>
                <div className="text-lg font-bold mt-1">{k.v}</div>
              </CrystalCard>
            ))}
          </div>

          <CrystalCard elevated className="p-5 space-y-4">
            <h2 className="text-base font-semibold">Vehicle Profitability Chart</h2>
            <VehicleRevenueChart data={report.vehicleBreakdown} />
          </CrystalCard>

          <CrystalCard className="p-5 space-y-3">
            <h2 className="text-base font-semibold">Vehicle-Wise Breakdown</h2>
            <div className="space-y-2">
              {report.vehicleBreakdown.map((v) => (
                <div
                  key={v.vehicle_id}
                  className="glass-surface rounded-xl p-3.5 grid grid-cols-2 sm:grid-cols-5 gap-2 text-xs sm:text-sm items-center"
                >
                  <div className="font-semibold col-span-2 sm:col-span-1">{v.name_en}</div>
                  <div>Bookings: {v.booking_count}</div>
                  <div>Rev: ৳{v.revenue_bdt.toLocaleString()}</div>
                  <div>Exp: ৳{v.expense_bdt.toLocaleString()}</div>
                  <div className="font-bold">Net: ৳{v.net_profit_bdt.toLocaleString()}</div>
                </div>
              ))}
            </div>
          </CrystalCard>
        </>
      ) : null}
    </div>
  );
}
