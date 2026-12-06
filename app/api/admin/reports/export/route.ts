import { requireAdminSession } from '@/lib/auth/admin-session';
import { NextRequest, NextResponse } from 'next/server';
import { buildSimplePdf, type PdfLine } from '@/lib/export/pdf';
import { buildXlsxWorkbook } from '@/lib/export/xlsx';
import { apiError } from '@/lib/http/api';
import { getAdminDashboardAnalytics } from '@/modules/reports/service';

export async function GET(req: NextRequest) {
  try {
    const session = await requireAdminSession('reports.read');
    const sp = req.nextUrl.searchParams;
    const format = sp.get('format') || 'xlsx';
    const data = await getAdminDashboardAnalytics(
      session,
      sp.get('from') || undefined,
      sp.get('to') || undefined
    );

    if (format === 'pdf') {
      const lines: PdfLine[] = [
        { text: 'Executive Summary (BDT)', bold: true, size: 12, gapAfter: 4 },
        { text: `Total Rental Revenue: BDT ${data.kpis.totalRevenueBdt.toLocaleString()}` },
        { text: `Operating Expenses: BDT ${data.kpis.totalExpensesBdt.toLocaleString()}` },
        { text: `Net Profit: BDT ${data.kpis.netProfitBdt.toLocaleString()}` },
        { text: `Outstanding Rental Receivables: BDT ${data.kpis.outstandingPaymentsBdt.toLocaleString()}` },
        { text: `Held Security Deposits (Liability): BDT ${data.kpis.heldDepositsBdt.toLocaleString()}`, gapAfter: 10 },
        { text: 'Vehicle-wise Profitability', bold: true, size: 12, gapAfter: 4 },
        ...data.vehicleBreakdown.map((v) => ({
          text: `${v.name_en} - Bookings: ${v.booking_count} | Rev: BDT ${v.revenue_bdt.toLocaleString()} | Exp: BDT ${v.expense_bdt.toLocaleString()} | Net: BDT ${v.net_profit_bdt.toLocaleString()}`,
        })),
      ];

      const pdfBytes = buildSimplePdf(
        'VENTURES TRAVEL - FINANCIAL & FLEET REPORT',
        `Generated: ${new Date().toUTCString()}`,
        lines
      );

      return new NextResponse(Buffer.from(pdfBytes), {
        status: 200,
        headers: {
          'Content-Type': 'application/pdf',
          'Content-Disposition': 'attachment; filename="ventures-travel-financial-report.pdf"',
        },
      });
    }

    const xlsxBytes = buildXlsxWorkbook([
      {
        name: 'Executive KPIs',
        rows: [
          ['Metric', 'Value'],
          ['Business Name', 'Ventures Travel'],
          ['Total Vehicles', data.fleetCounts.total],
          ['Available Now', data.fleetCounts.availableNow],
          ['Confirmed Bookings', data.kpis.confirmedBookings],
          ['Active Rentals', data.kpis.activeRentals],
          ['Total Rental Revenue (BDT)', data.kpis.totalRevenueBdt],
          ['Operating Expenses (BDT)', data.kpis.totalExpensesBdt],
          ['Net Profit (BDT)', data.kpis.netProfitBdt],
          ['Outstanding Payments (BDT)', data.kpis.outstandingPaymentsBdt],
          ['Security Deposits Held (BDT)', data.kpis.heldDepositsBdt],
        ],
      },
      {
        name: 'Vehicle Profitability',
        rows: [
          ['Vehicle', 'Bookings', 'Revenue (BDT)', 'Expenses (BDT)', 'Net Profit (BDT)'],
          ...data.vehicleBreakdown.map((v) => [
            v.name_en,
            v.booking_count,
            v.revenue_bdt,
            v.expense_bdt,
            v.net_profit_bdt,
          ]),
        ],
      },
    ]);

    return new NextResponse(Buffer.from(xlsxBytes), {
      status: 200,
      headers: {
        'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        'Content-Disposition': 'attachment; filename="ventures-travel-report.xlsx"',
      },
    });
  } catch (err) {
    return apiError(err, 500);
  }
}
