import { NextRequest, NextResponse } from 'next/server';
import PDFDocument from 'pdfkit';
import { getAdminSession } from '@/lib/auth/admin-session';
import { dbQuery } from '@/lib/db/postgres';
import { apiError } from '@/lib/http/api';
import { hashTrackingToken } from '@/lib/security/tokens';

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const token = req.nextUrl.searchParams.get('token');
    const docType = req.nextUrl.searchParams.get('type') || 'invoice';
    const session = await getAdminSession();

    if (!session && !token) {
      return NextResponse.json({ error: 'Authentication or valid guest token required.' }, { status: 401 });
    }

    const res = await dbQuery<{
      id: string;
      booking_code: string;
      tracking_token_hash: string;
      status: string;
      customer_name: string;
      customer_phone: string;
      customer_email: string | null;
      pickup_datetime: string;
      return_datetime: string;
      pickup_location: string;
      delivery_preference: string;
      estimated_total_bdt: string;
      final_total_bdt: string;
      security_deposit_bdt: string;
      paid_rental_bdt: string;
      paid_deposit_bdt: string;
      late_fee_bdt: string;
      vehicle_name_en: string;
      vehicle_reg: string;
      agreement_number: string | null;
      terms_snapshot_en: string | null;
    }>(
      `SELECT b.*, v.name_en AS vehicle_name_en, v.registration_number AS vehicle_reg,
              ra.agreement_number, ra.terms_snapshot_en
       FROM bookings b
       JOIN vehicles v ON v.id = b.vehicle_id
       LEFT JOIN rental_agreements ra ON ra.booking_id = b.id
       WHERE b.id = $1 LIMIT 1`,
      [id]
    );
    const row = res.rows[0];
    if (!row) {
      return NextResponse.json({ error: 'Booking not found.' }, { status: 404 });
    }

    if (!session && token && hashTrackingToken(token) !== row.tracking_token_hash) {
      return NextResponse.json({ error: 'Invalid tracking token.' }, { status: 403 });
    }

    const pdfBuffer = await new Promise<Buffer>((resolve, reject) => {
      const doc = new PDFDocument({ size: 'A4', margin: 48 });
      const chunks: Buffer[] = [];
      doc.on('data', (c: Buffer) => chunks.push(c));
      doc.on('end', () => resolve(Buffer.concat(chunks)));
      doc.on('error', reject);

      doc.fontSize(22).font('Helvetica-Bold').text('SHRABON MOTION', { align: 'left' });
      doc.fontSize(10).font('Helvetica').fillColor('#555555').text('Premium Car Rental Platform • Dhaka, Bangladesh');
      doc.moveDown(0.5);
      doc.moveTo(48, doc.y).lineTo(547, doc.y).strokeColor('#111111').lineWidth(1).stroke();
      doc.moveDown(1);

      const title =
        docType === 'agreement'
          ? `RENTAL AGREEMENT (${row.agreement_number || row.booking_code})`
          : docType === 'receipt'
            ? `PAYMENT RECEIPT — ${row.booking_code}`
            : `BOOKING INVOICE — ${row.booking_code}`;

      doc.fillColor('#000000').fontSize(15).font('Helvetica-Bold').text(title);
      doc.moveDown(0.8);

      doc.fontSize(10).font('Helvetica');
      const lines: Array<[string, string]> = [
        ['Booking Reference:', row.booking_code],
        ['Current Status:', row.status.toUpperCase()],
        ['Guest Name:', row.customer_name],
        ['Mobile:', session ? row.customer_phone : row.customer_phone.replace(/(\d{4})\d+(\d{2})/, '$1*****$2')],
        ['Vehicle:', `${row.vehicle_name_en} (${row.vehicle_reg})`],
        ['Pickup Window:', `${new Date(row.pickup_datetime).toUTCString()}`],
        ['Return Window:', `${new Date(row.return_datetime).toUTCString()}`],
        ['Pickup Location:', row.pickup_location],
        ['Handover Option:', row.delivery_preference],
      ];

      for (const [k, v] of lines) {
        doc.font('Helvetica-Bold').text(k, { continued: true }).font('Helvetica').text(` ${v}`);
      }

      doc.moveDown(1);
      doc.fontSize(12).font('Helvetica-Bold').text('Financial Summary (BDT)');
      doc.moveDown(0.4);
      doc.fontSize(10).font('Helvetica');
      doc.text(`Estimated / Contracted Rental Total: BDT ${Number(row.final_total_bdt).toLocaleString()}`);
      doc.text(`Late Return Fees: BDT ${Number(row.late_fee_bdt).toLocaleString()}`);
      doc.text(`Rental Paid to Date: BDT ${Number(row.paid_rental_bdt).toLocaleString()}`);
      doc.text(
        `Rental Balance Due: BDT ${Math.max(0, Number(row.final_total_bdt) - Number(row.paid_rental_bdt)).toLocaleString()}`
      );
      doc.moveDown(0.4);
      doc.text(`Refundable Security Deposit Required: BDT ${Number(row.security_deposit_bdt).toLocaleString()}`);
      doc.text(`Security Deposit Held (Tracked Separately): BDT ${Number(row.paid_deposit_bdt).toLocaleString()}`);

      if (docType === 'agreement' && row.terms_snapshot_en) {
        doc.moveDown(1.2);
        doc.fontSize(12).font('Helvetica-Bold').text('Rental Terms Snapshot');
        doc.moveDown(0.4);
        doc.fontSize(9.5).font('Helvetica').text(row.terms_snapshot_en);
      }

      doc.moveDown(2);
      doc.fontSize(8.5).fillColor('#666666').text('Issued electronically by Shrabon Motion • House 18, Road 11, Banani, Dhaka 1213');
      doc.end();
    });

    return new NextResponse(new Uint8Array(pdfBuffer), {
      status: 200,
      headers: {
        'Content-Type': 'application/pdf',
        'Content-Disposition': `inline; filename="shrabon-motion-${row.booking_code}-${docType}.pdf"`,
      },
    });
  } catch (err) {
    return apiError(err, 500);
  }
}
