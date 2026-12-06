import { NextRequest, NextResponse } from 'next/server';
import { hasPermission } from '@/lib/security/permissions';
import { getAdminSession } from '@/lib/auth/admin-session';
import { dbQuery } from '@/lib/db/postgres';
import { buildSimplePdf, type PdfLine } from '@/lib/export/pdf';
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
    if (!['invoice', 'receipt', 'agreement'].includes(docType)) {
      return NextResponse.json({ error: 'Invalid document type.' }, { status: 400 });
    }
    const session = await getAdminSession();

    const staffAccess = session && hasPermission(session, 'bookings.read');
    if (session && !staffAccess && !token) {
      return NextResponse.json({ error: 'Insufficient permissions.' }, { status: 403 });
    }
    if (!staffAccess && !token) {
      return NextResponse.json({ error: 'Authentication or valid guest token required.' }, { status: 401 });
    }

    const res = await dbQuery<{
      id: string;
      booking_code: string;
      tracking_token_hash: string;
      status: string;
      customer_name: string;
      customer_phone: string;
      pickup_datetime: string;
      return_datetime: string;
      pickup_location: string;
      delivery_preference: string;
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

    if (!staffAccess && token && hashTrackingToken(token) !== row.tracking_token_hash) {
      return NextResponse.json({ error: 'Invalid tracking token.' }, { status: 403 });
    }

    const title =
      docType === 'agreement'
        ? `RENTAL AGREEMENT (${row.agreement_number || row.booking_code})`
        : docType === 'receipt'
          ? `PAYMENT RECEIPT - ${row.booking_code}`
          : `BOOKING INVOICE - ${row.booking_code}`;

    const lines: PdfLine[] = [
      { text: `Booking Reference: ${row.booking_code}`, bold: true },
      { text: `Current Status: ${row.status.toUpperCase()}` },
      { text: `Guest Name: ${row.customer_name}` },
      {
        text: `Mobile: ${staffAccess ? row.customer_phone : row.customer_phone.replace(/(\d{4})\d+(\d{2})/, '$1*****$2')}`,
      },
      { text: `Vehicle: ${row.vehicle_name_en} (${row.vehicle_reg})` },
      { text: `Pickup Window: ${new Date(row.pickup_datetime).toUTCString()}` },
      { text: `Return Window: ${new Date(row.return_datetime).toUTCString()}` },
      { text: `Pickup Location: ${row.pickup_location}` },
      { text: `Handover Option: ${row.delivery_preference}`, gapAfter: 10 },
      { text: 'Financial Summary (BDT)', bold: true, size: 12, gapAfter: 4 },
      { text: `Contracted Rental Total: BDT ${Number(row.final_total_bdt).toLocaleString()}` },
      { text: `Late Return Fees: BDT ${Number(row.late_fee_bdt).toLocaleString()}` },
      { text: `Rental Paid to Date: BDT ${Number(row.paid_rental_bdt).toLocaleString()}` },
      {
        text: `Rental Balance Due: BDT ${Math.max(0, Number(row.final_total_bdt) - Number(row.paid_rental_bdt)).toLocaleString()}`,
      },
      { text: `Security Deposit Required: BDT ${Number(row.security_deposit_bdt).toLocaleString()}` },
      { text: `Security Deposit Held (Tracked Separately): BDT ${Number(row.paid_deposit_bdt).toLocaleString()}`, gapAfter: 10 },
    ];

    if (docType === 'agreement' && row.terms_snapshot_en) {
      lines.push({ text: 'Rental Terms Snapshot', bold: true, size: 12, gapAfter: 4 });
      for (const termLine of row.terms_snapshot_en.split('\n')) {
        lines.push({ text: termLine, size: 9 });
      }
    }

    const pdfBytes = buildSimplePdf(
      title,
      'Your Journey. Your Freedom. — Lake City Concord, Khilkhet, Dhaka 1229',
      lines
    );

    return new NextResponse(Buffer.from(pdfBytes), {
      status: 200,
      headers: {
        'Content-Type': 'application/pdf',
        'Content-Disposition': `inline; filename="ventures-travel-${row.booking_code}-${docType}.pdf"`,
      },
    });
  } catch (err) {
    return apiError(err, 500);
  }
}
