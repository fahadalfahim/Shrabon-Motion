import React from 'react';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArrowRight, ExternalLink, MessageCircle, ShieldCheck } from 'lucide-react';
import { formatDhakaDateTime } from '@/lib/date/dhaka';
import { getRequestLocale, getMessages } from '@/lib/i18n/server';
import { loadPublicCms } from '@/lib/cms/public-data';
import { getGuestBookingByTrackingToken } from '@/modules/bookings/service';
import { CrystalBadge, CrystalCard } from '@/components/glass/CrystalCard';
import { AnimatedSuccessCheck } from '@/components/customer/AnimatedSuccessCheck';
import { BookingSuccessTracker } from '@/components/analytics/BookingSuccessTracker';
import { TrackedExternalLink } from '@/components/analytics/TrackedExternalLink';
import { buildCanonicalMetadata } from '@/lib/seo/metadata';

export const dynamic = 'force-dynamic';

export const metadata = buildCanonicalMetadata({
  title: 'Booking Request Submitted — Ventures Travel',
  description: 'Confirmation and encrypted tracking details for your rental request.',
  path: '/booking/success',
  noIndex: true,
});

export default async function BookingSuccessPage({
  searchParams,
}: {
  searchParams: Promise<{ code?: string; token?: string }>;
}) {
  const sp = await searchParams;
  const token = sp.token;
  if (!token) {
    notFound();
  }

  const persisted = await getGuestBookingByTrackingToken(token);
  if (!persisted) {
    notFound();
  }

  const locale = await getRequestLocale();
  const t = getMessages(locale);
  const cms = await loadPublicCms(locale);
  const b = persisted.booking;
  const v = persisted.vehicle;

  const durationHrs = Math.max(
    1,
    Math.round((new Date(b.return_datetime).getTime() - new Date(b.pickup_datetime).getTime()) / 3600000)
  );
  const whatsappText = encodeURIComponent(
    `Hello Ventures Travel, I just submitted rental request ${b.booking_code} for ${v.name_en}.`
  );
  const whatsappHref = `https://wa.me/${cms.brand.whatsapp.replace(/[^\d]/g, '')}?text=${whatsappText}`;

  return (
    <div className="px-3 sm:px-6 pt-8 pb-16">
      <BookingSuccessTracker
        bookingCode={b.booking_code}
        vehicleName={v.name_en}
        totalBdt={Number(b.final_total_bdt)}
      />
      <div className="mx-auto max-w-3xl">
        <CrystalCard elevated className="p-6 sm:p-10 space-y-6">
          <div className="text-center space-y-3">
            <AnimatedSuccessCheck />
            <CrystalBadge tone="warning">{t.booking.success.statusPending}</CrystalBadge>
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">
              {t.booking.success.title}
            </h1>
            <p className="text-sm text-[var(--text-secondary)] max-w-xl mx-auto">
              {t.booking.success.subtitle}
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="glass-surface rounded-2xl p-4">
              <div className="text-xs uppercase text-[var(--text-muted)]">
                {t.booking.success.bookingId}
              </div>
              <div className="text-xl font-bold font-mono tracking-wider mt-1">
                {b.booking_code}
              </div>
            </div>
            <div className="glass-surface rounded-2xl p-4">
              <div className="text-xs uppercase text-[var(--text-muted)]">
                {t.booking.breakdown.estimatedTotal}
              </div>
              <div className="text-xl font-bold mt-1">
                ৳{b.estimated_total_bdt.toLocaleString()}
              </div>
            </div>
            <div className="glass-surface rounded-2xl p-4">
              <div className="text-xs uppercase text-[var(--text-muted)]">Vehicle</div>
              <div className="text-sm font-semibold mt-1">
                {locale === 'bn' ? v.name_bn : v.name_en}
              </div>
              <div className="text-xs text-[var(--text-muted)]">{durationHrs} hours total</div>
            </div>
            <div className="glass-surface rounded-2xl p-4">
              <div className="text-xs uppercase text-[var(--text-muted)]">Schedule</div>
              <div className="text-xs font-medium mt-1">
                {formatDhakaDateTime(b.pickup_datetime)}
              </div>
              <div className="text-xs text-[var(--text-muted)]">
                → {formatDhakaDateTime(b.return_datetime)}
              </div>
            </div>
          </div>

          {b.hold_active && b.hold_expires_at ? (
            <div
              style={{
                backgroundColor: 'var(--status-info-bg)',
                borderColor: 'var(--status-info-border)',
              }}
              className="rounded-xl border p-3.5 text-xs flex items-center gap-2.5"
            >
              <ShieldCheck className="w-4 h-4 shrink-0" />
              <span>
                {t.booking.success.holdNotice}:{' '}
                <strong>{formatDhakaDateTime(b.hold_expires_at)}</strong>
              </span>
            </div>
          ) : null}

          <div className="glass-surface rounded-2xl p-4 space-y-2">
            <h2 className="text-sm font-semibold">{t.booking.success.nextStepsTitle}</h2>
            <ul className="space-y-1.5 text-xs sm:text-sm text-[var(--text-secondary)]">
              {t.booking.success.nextSteps.map((s, idx) => (
                <li key={idx} className="flex items-start gap-2">
                  <span className="font-mono text-xs text-[var(--text-muted)]">0{idx + 1}.</span>
                  <span>{s}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
            <Link
              href={`/booking/track/${encodeURIComponent(token)}`}
              style={{
                backgroundColor: 'var(--cta-primary-bg)',
                color: 'var(--cta-primary-text)',
              }}
              className="min-h-[48px] px-5 rounded-xl flex items-center justify-center gap-2 text-sm font-semibold"
            >
              <span>{t.booking.success.trackButton}</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
            <TrackedExternalLink
              href={whatsappHref}
              eventName="whatsapp_click"
              eventParams={{ location: 'booking_success', booking_code: b.booking_code }}
              className="glass-interactive min-h-[48px] px-5 rounded-xl flex items-center justify-center gap-2 text-sm font-medium"
            >
              <MessageCircle className="w-4 h-4" />
              <span>{t.booking.success.whatsappButton}</span>
              <ExternalLink className="w-3.5 h-3.5 opacity-60" />
            </TrackedExternalLink>
          </div>
        </CrystalCard>
      </div>
    </div>
  );
}
