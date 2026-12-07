import React from 'react';
import { notFound } from 'next/navigation';
import Link from 'next/link';
import { FileText, Lock, MessageCircle } from 'lucide-react';
import { formatDhakaDateTime } from '@/lib/date/dhaka';
import { getRequestLocale, getMessages } from '@/lib/i18n/server';
import { loadPublicCms } from '@/lib/cms/public-data';
import { getGuestBookingByTrackingToken } from '@/modules/bookings/service';
import { CrystalBadge, CrystalCard } from '@/components/glass/CrystalCard';
import { GuestPaymentSubmitCard } from '@/components/customer/GuestPaymentSubmitCard';
import { PaymentMethodBrandBadge } from '@/components/payments/PaymentMethodIcons';
import { buildCanonicalMetadata } from '@/lib/seo/metadata';

export const dynamic = 'force-dynamic';

export const metadata = buildCanonicalMetadata({
  title: 'Booking Status & Receipt',
  description: 'Encrypted guest booking tracking page.',
  path: '/booking/track',
  noIndex: true,
});

export default async function GuestBookingTrackPage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;
  const data = await getGuestBookingByTrackingToken(token);
  if (!data) {
    notFound();
  }

  const locale = await getRequestLocale();
  const t = getMessages(locale);
  const cms = await loadPublicCms(locale);
  const b = data.booking;
  const v = data.vehicle;

  const statusTone =
    b.status === 'confirmed' || b.status === 'active' || b.status === 'completed'
      ? 'success'
      : b.status === 'rejected' || b.status === 'cancelled'
        ? 'danger'
        : 'warning';

  const balanceDue = Math.max(0, b.final_total_bdt - b.paid_rental_bdt);

  return (
    <div className="px-3 sm:px-6 pt-6 sm:pt-10 pb-16">
      <div className="mx-auto max-w-4xl space-y-6">
        <CrystalCard elevated className="p-5 sm:p-8 space-y-5">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <div className="inline-flex items-center gap-1.5 text-xs text-[var(--text-muted)]">
                <Lock className="w-3.5 h-3.5" />
                <span>{t.booking.track.protectedNote}</span>
              </div>
              <h1 className="text-2xl sm:text-3xl font-bold tracking-tight mt-1">
                {t.booking.track.title}: <span className="font-mono">{b.booking_code}</span>
              </h1>
            </div>
            <CrystalBadge tone={statusTone} className="text-xs uppercase px-3 py-1.5">
              {b.status.replace('_', ' ')}
            </CrystalBadge>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="glass-surface rounded-2xl p-4 flex items-center gap-3.5">
              {v.image ? (
                <img
                  src={v.image}
                  alt={v.name_en}
                  className="w-24 aspect-video rounded-xl object-cover border border-[var(--glass-border)] shrink-0"
                />
              ) : null}
              <div className="min-w-0">
                <div className="text-xs uppercase text-[var(--text-muted)]">{v.category}</div>
                <div className="font-semibold truncate">
                  {locale === 'bn' ? v.name_bn : v.name_en}
                </div>
                <div className="text-xs text-[var(--text-secondary)]">
                  {b.pickup_location}
                  {b.dropoff_location ? ` → ${b.dropoff_location}` : ''}
                </div>
              </div>
            </div>

            <div className="glass-surface rounded-2xl p-4 space-y-1 text-xs sm:text-sm">
              <div className="text-xs uppercase text-[var(--text-muted)]">Rental Window</div>
              <div>
                <strong>Pickup:</strong> {formatDhakaDateTime(b.pickup_datetime)}
              </div>
              <div>
                <strong>Return:</strong> {formatDhakaDateTime(b.return_datetime)}
              </div>
              <div className="text-xs text-[var(--text-muted)]">
                Guest: {b.customer_name} ({b.customer_phone_masked})
              </div>
              {b.customer_notes ? (
                <div className="text-xs text-[var(--text-secondary)] pt-0.5">
                  <strong>Notes:</strong> {b.customer_notes}
                </div>
              ) : null}
            </div>
          </div>

          {/* Financial Summary */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="glass-surface rounded-xl p-3.5">
              <div className="text-[11px] uppercase text-[var(--text-muted)]">Contract Total</div>
              <div className="text-lg font-bold">৳{b.final_total_bdt.toLocaleString()}</div>
            </div>
            <div className="glass-surface rounded-xl p-3.5">
              <div className="text-[11px] uppercase text-[var(--text-muted)]">Rental Paid</div>
              <div className="text-lg font-bold">৳{b.paid_rental_bdt.toLocaleString()}</div>
            </div>
            <div className="glass-surface rounded-xl p-3.5">
              <div className="text-[11px] uppercase text-[var(--text-muted)]">Balance Due</div>
              <div className="text-lg font-bold">৳{balanceDue.toLocaleString()}</div>
            </div>
            <div className="glass-surface rounded-xl p-3.5">
              <div className="text-[11px] uppercase text-[var(--text-muted)]">Security Deposit</div>
              <div className="text-lg font-bold">
                ৳{b.paid_deposit_bdt.toLocaleString()} / ৳{b.security_deposit_bdt.toLocaleString()}
              </div>
            </div>
          </div>

          <div className="flex flex-wrap gap-2.5">
            <a
              href={`/api/bookings/${b.id}/invoice?token=${encodeURIComponent(token)}&type=invoice`}
              target="_blank"
              rel="noopener noreferrer"
              className="glass-interactive min-h-[44px] px-4 rounded-xl inline-flex items-center gap-2 text-xs sm:text-sm font-medium"
            >
              <FileText className="w-4 h-4" />
              <span>Download PDF Invoice</span>
            </a>
            <a
              href={`/api/bookings/${b.id}/invoice?token=${encodeURIComponent(token)}&type=agreement`}
              target="_blank"
              rel="noopener noreferrer"
              className="glass-interactive min-h-[44px] px-4 rounded-xl inline-flex items-center gap-2 text-xs sm:text-sm font-medium"
            >
              <FileText className="w-4 h-4" />
              <span>Rental Agreement PDF</span>
            </a>
            <a
              href={`https://wa.me/${cms.brand.whatsapp.replace(/[^\d]/g, '')}?text=${encodeURIComponent(
                `Hello Ventures Travel, inquiry regarding booking ${b.booking_code}`
              )}`}
              target="_blank"
              rel="noopener noreferrer"
              className="glass-interactive min-h-[44px] px-4 rounded-xl inline-flex items-center gap-2 text-xs sm:text-sm font-medium"
            >
              <MessageCircle className="w-4 h-4" />
              <span>WhatsApp Support</span>
            </a>
          </div>
        </CrystalCard>

        {/* Status Timeline */}
        <CrystalCard className="p-5 sm:p-6 space-y-4">
          <h2 className="text-base sm:text-lg font-semibold">{t.booking.track.timeline}</h2>
          <div className="space-y-2.5">
            {data.history.map((h) => (
              <div
                key={h.id}
                className="glass-surface rounded-xl px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs sm:text-sm"
              >
                <div>
                  <span className="font-semibold uppercase">{h.to_status}</span>
                  {h.reason ? (
                    <span className="text-[var(--text-secondary)]"> — {h.reason}</span>
                  ) : null}
                </div>
                <span className="text-xs text-[var(--text-muted)]">
                  {formatDhakaDateTime(h.created_at)}
                </span>
              </div>
            ))}
          </div>
        </CrystalCard>

        {data.payments.length > 0 ? (
          <CrystalCard className="p-5 sm:p-6 space-y-4">
            <h2 className="text-base sm:text-lg font-semibold">{t.booking.track.payments}</h2>
            <div className="space-y-2.5">
              {data.payments.map((p) => (
                <div
                  key={p.id}
                  className="glass-surface rounded-xl px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-xs sm:text-sm"
                >
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2 font-semibold">
                      <PaymentMethodBrandBadge method={p.method} />
                      <span>{p.receipt_number}</span>
                      <CrystalBadge tone={p.status === 'pending' ? 'warning' : 'success'}>
                        {p.status === 'pending' ? 'Pending Verification' : 'Verified'}
                      </CrystalBadge>
                    </div>
                    <div className="text-xs text-[var(--text-muted)] capitalize">
                      {p.payment_category.replace('_', ' ')} • {formatDhakaDateTime(p.paid_at)}
                      {p.reference_number ? ` • Ref: ${p.reference_number}` : ''}
                    </div>
                  </div>
                  <div className="font-bold">৳{p.amount_bdt.toLocaleString()}</div>
                </div>
              ))}
            </div>
          </CrystalCard>
        ) : null}

        <GuestPaymentSubmitCard
          token={token}
          bookingCode={b.booking_code}
          balanceDueBdt={balanceDue}
          securityDepositBdt={b.security_deposit_bdt}
          bookingStatus={b.status}
        />

        <div className="text-center">
          <Link href="/cars" className="text-xs text-[var(--text-muted)] hover:underline">
            ← Browse Ventures Travel Fleet
          </Link>
        </div>
      </div>
    </div>
  );
}
