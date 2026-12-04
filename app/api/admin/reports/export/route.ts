import { NextRequest, NextResponse } from 'next/server';
import ExcelJS from 'exceljs';
import PDFDocument from 'pdfkit';
import { requireAdminSession } from '@/lib/auth/admin-session';
import { apiError } from '@/lib/http/api';
import { getAdminDashboardAnalytics } from '@/modules/reports/service';

export async function GET(req: NextRequest) {
  try {
    await requireAdminSession('reports.read');
    const sp = req.nextUrl.searchParams;
    const format = sp.get('format') || 'xlsx';
    const data = await getAdminDashboardAnalytics(
      sp.get('from') || undefined,
      sp.get('to') || undefined
    );

    if (format === 'pdf') {
      const pdfBuffer = await new Promise<Buffer>((resolve, reject) => {
        const doc = new PDFDocument({ size: 'A4', margin: 48 });
        const chunks: Buffer[] = [];
        doc.on('data', (c: Buffer) => chunks.push(c));
        doc.on('end', () => resolve(Buffer.concat(chunks)));
        doc.on('error', reject);

        doc.fontSize(20).font('Helvetica-Bold').text('SHRABON MOTION — FINANCIAL & FLEET REPORT');
        doc.fontSize(10).font('Helvetica').fillColor('#555555').text(`Generated: ${new Date().toUTCString()}`);
        doc.moveDown(1);

        doc.fillColor('#000000').fontSize(13).font('Helvetica-Bold').text('Executive Summary (BDT)');
        doc.fontSize(10).font('Helvetica');
        doc.text(`Total Rental Revenue: BDT ${data.kpis.totalRevenueBdt.toLocaleString()}`);
        doc.text(`Operating Expenses: BDT ${data.kpis.totalExpensesBdt.toLocaleString()}`);
        doc.text(`Net Profit: BDT ${data.kpis.netProfitBdt.toLocaleString()}`);
        doc.text(`Outstanding Rental Receivables: BDT ${data.kpis.outstandingPaymentsBdt.toLocaleString()}`);
        doc.text(`Held Security Deposits (Liability): BDT ${data.kpis.heldDepositsBdt.toLocaleString()}`);
        doc.moveDown(1);

        doc.fontSize(13).font('Helvetica-Bold').text('Vehicle-wise Profitability');
        doc.moveDown(0.4);
        doc.fontSize(10).font('Helvetica');
        for (const v of data.vehicleBreakdown) {
          doc.text(
            `${v.name_en} — Bookings: ${v.booking_count} | Revenue: BDT ${v.revenue_bdt.toLocaleString()} | Expenses: BDT ${v.expense_bdt.toLocaleString()} | Net: BDT ${v.net_profit_bdt.toLocaleString()}`
          );
        }

        doc.end();
      });

      return new NextResponse(new Uint8Array(pdfBuffer), {
        status: 200,
        headers: {
          'Content-Type': 'application/pdf',
          'Content-Disposition': 'attachment; filename="shrabon-motion-financial-report.pdf"',
        },
      });
    }

    const wb = new ExcelJS.Workbook();
    wb.creator = 'Shrabon Motion';
    const summarySheet = wb.addWorksheet('Executive KPIs');
    summarySheet.addRow(['Metric', 'Value']);
    summarySheet.addRow(['Business Name', 'Shrabon Motion']);
    summarySheet.addRow(['Total Vehicles', data.fleetCounts.total]);
    summarySheet.addRow(['Available Now', data.fleetCounts.availableNow]);
    summarySheet.addRow(['Confirmed Bookings', data.kpis.confirmedBookings]);
    summarySheet.addRow(['Active Rentals', data.kpis.activeRentals]);
    summarySheet.addRow(['Total Rental Revenue (BDT)', data.kpis.totalRevenueBdt]);
    summarySheet.addRow(['Operating Expenses (BDT)', data.kpis.totalExpensesBdt]);
    summarySheet.addRow(['Net Profit (BDT)', data.kpis.netProfitBdt]);
    summarySheet.addRow(['Outstanding Payments (BDT)', data.kpis.outstandingPaymentsBdt]);
    summarySheet.addRow(['Security Deposits Held (BDT)', data.kpis.heldDepositsBdt]);

    const vehicleSheet = wb.addWorksheet('Vehicle Profitability');
    vehicleSheet.addRow(['Vehicle', 'Confirmed/Active/Completed', 'Revenue (BDT)', 'Expenses (BDT)', 'Net Profit (BDT)']);
    for (const v of data.vehicleBreakdown) {
      vehicleSheet.addRow([v.name_en, v.booking_count, v.revenue_bdt, v.expense_bdt, v.net_profit_bdt]);
    }

    const buffer = await wb.xlsx.writeBuffer();
    return new NextResponse(Buffer.from(buffer), {
      status: 200,
      headers: {
        'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        'Content-Disposition': 'attachment; filename="shrabon-motion-report.xlsx"',
      },
    });
  } catch (err) {
    return apiError(err, 500);
  }
}
