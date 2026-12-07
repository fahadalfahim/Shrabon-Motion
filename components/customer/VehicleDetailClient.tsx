'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  ArrowRight,
  CalendarCheck,
  Check,
  CheckCircle2,
  ShieldAlert,
  ShieldCheck,
} from 'lucide-react';
import { useApp } from '@/components/providers/AppProvider';
import { trackEvent } from '@/lib/analytics/gtag';
import { toSafeIso } from '@/lib/date/dhaka';
import { CrystalBadge, CrystalCard } from '@/components/glass/CrystalCard';
import { CrystalField, CrystalInput } from '@/components/glass/CrystalInput';
import { BkashLogo, NagadLogo, RocketLogo } from '@/components/payments/PaymentMethodIcons';
import type { AvailabilityCheckResult, PriceBreakdown, Vehicle } from '@/types';

function defaultInput(hoursAhead: number): string {
  const d = new Date(Date.now() + hoursAhead * 3600 * 1000);
  d.setMinutes(0, 0, 0);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:00`;
}

export function VehicleDetailClient({
  vehicle,
  initialPickup,
  initialReturn,
}: {
  vehicle: Vehicle;
  initialPickup?: string;
  initialReturn?: string;
}) {
  const { locale, messages } = useApp();
  const images = vehicle.images?.length
    ? vehicle.images
    : [{ id: 'fallback', vehicle_id: vehicle.id, url: '/images/cars/axio-main.webp', is_primary: true, sort_order: 1 }];
  const [activeImg, setActiveImg] = useState(images[0].url);
  const [pickup, setPickup] = useState(initialPickup || defaultInput(3));
  const [ret, setRet] = useState(initialReturn || defaultInput(27));
  const [avail, setAvail] = useState<AvailabilityCheckResult | null>(null);
  const [quote, setQuote] = useState<PriceBreakdown | null>(null);
  const [checking, setChecking] = useState(false);

  const name = locale === 'bn' ? vehicle.name_bn : vehicle.name_en;
  const description = locale === 'bn' ? vehicle.description_bn : vehicle.description_en;
  const terms = locale === 'bn' ? vehicle.terms_bn : vehicle.terms_en;
  const features = locale === 'bn' ? vehicle.features_bn : vehicle.features_en;

  useEffect(() => {
    trackEvent('view_item', {
      item_id: vehicle.id,
      item_name: vehicle.name_en,
      item_category: vehicle.category,
      price: vehicle.base_daily_rate_bdt,
      currency: 'BDT',
    });
  }, [vehicle.id, vehicle.name_en, vehicle.category, vehicle.base_daily_rate_bdt]);

  useEffect(() => {
    let cancelled = false;
    const run = async () => {
      const pIso = toSafeIso(pickup);
      const rIso = toSafeIso(ret);
      if (!pIso || !rIso) {
        setAvail(null);
        setQuote(null);
        return;
      }
      setChecking(true);
      try {
        const res = await fetch('/api/availability/check', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            vehicleId: vehicle.id,
            pickupDatetime: pIso,
            returnDatetime: rIso,
            deliveryPreference: 'pickup_hub',
            driveMode: 'with_driver',
          }),
        });
        if (!cancelled && res.ok) {
          const data = (await res.json()) as {
            availability: AvailabilityCheckResult;
            price: PriceBreakdown | null;
          };
          setAvail(data.availability);
          setQuote(data.price);
        }
      } finally {
        if (!cancelled) setChecking(false);
      }
    };
    run();
    return () => {
      cancelled = true;
    };
  }, [vehicle.id, pickup, ret]);

  const pIsoHref = toSafeIso(pickup);
  const rIsoHref = toSafeIso(ret);
  const bookingHref =
    pIsoHref && rIsoHref
      ? `/booking/${vehicle.id}?pickup=${encodeURIComponent(pIsoHref)}&return=${encodeURIComponent(rIsoHref)}`
      : `/booking/${vehicle.id}`;

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-start">
      {/* Left: Studio Gallery -> Core Narrative & Specs -> Equipped Features */}
      <div className="lg:col-span-7 space-y-6 min-w-0">
        {/* Top Unified Vehicle Headline & Daily Rate Banner */}
        <CrystalCard elevated className="p-5 sm:p-6">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="space-y-1 min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-[11px] uppercase tracking-[0.16em] text-[var(--text-muted)] font-semibold">
                  {vehicle.brand} • {vehicle.category} • {vehicle.year}
                </span>
                <CrystalBadge tone={vehicle.effective_status === 'available' ? 'success' : 'warning'}>
                  {messages.cars.status[vehicle.effective_status || 'available']}
                </CrystalBadge>
              </div>
              <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">{name}</h1>
            </div>
            <div className="glass-surface rounded-2xl px-4 py-2.5 shrink-0 text-right">
              <div className="text-[10px] uppercase tracking-[0.14em] text-[var(--text-muted)]">
                Daily Rate
              </div>
              <div className="text-xl sm:text-2xl font-bold tracking-tight">
                ৳{vehicle.base_daily_rate_bdt.toLocaleString()}
              </div>
            </div>
          </div>
          <p className="text-sm sm:text-base text-[var(--text-secondary)] leading-relaxed mt-3">
            {description}
          </p>
        </CrystalCard>

        <CrystalCard elevated className="p-3 sm:p-4 space-y-3">
          <div className="relative aspect-video w-full rounded-2xl overflow-hidden bg-black/50">
            <img
              src={activeImg}
              alt={`${name} — ${vehicle.brand} ${vehicle.year} Car Rental in Bangladesh`}
              decoding="async"
              className="w-full h-full object-cover"
            />
          </div>
          {images.length > 1 ? (
            <div className="grid grid-cols-4 sm:grid-cols-5 gap-2">
              {images.map((img, idx) => (
                <button
                  key={img.id}
                  type="button"
                  onClick={() => setActiveImg(img.url)}
                  className={`aspect-video rounded-xl overflow-hidden border transition-all cursor-pointer active:scale-95 ${
                    activeImg === img.url
                      ? 'border-[var(--cta-primary-border)] ring-2 ring-[var(--focus-ring)]'
                      : 'border-[var(--glass-border-subtle)] opacity-75 hover:opacity-100'
                  }`}
                >
                  <img
                    src={img.url}
                    alt={`${name} gallery view ${idx + 1}`}
                    loading="lazy"
                    decoding="async"
                    className="w-full h-full object-cover"
                  />
                </button>
              ))}
            </div>
          ) : null}
        </CrystalCard>

        <CrystalCard className="p-5 sm:p-6 space-y-4">
          <h2 className="text-sm uppercase tracking-[0.14em] text-[var(--text-muted)] font-semibold">
            {locale === 'bn' ? 'প্রযুক্তিগত বিবরণ' : 'Technical Specifications'}
          </h2>
          {/* Core Balanced 3-Column Spec Matrix */}
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
            <div className="glass-surface rounded-xl p-3">
              <div className="text-[11px] uppercase text-[var(--text-muted)]">Transmission</div>
              <div className="text-sm font-semibold uppercase mt-0.5">{vehicle.transmission}</div>
            </div>
            <div className="glass-surface rounded-xl p-3">
              <div className="text-[11px] uppercase text-[var(--text-muted)]">Fuel / Power</div>
              <div className="text-sm font-semibold capitalize mt-0.5">{vehicle.fuel_type}</div>
            </div>
            <div className="glass-surface rounded-xl p-3 col-span-2 sm:col-span-1">
              <div className="text-[11px] uppercase text-[var(--text-muted)]">Seating &amp; Luggage</div>
              <div className="text-sm font-semibold mt-0.5">
                {vehicle.seats} Seats • {vehicle.luggage_capacity} Bags
              </div>
            </div>
            {Object.entries(vehicle.specs || {}).map(([k, v]) => (
              <div key={k} className="glass-surface rounded-xl p-3">
                <div className="text-[11px] uppercase text-[var(--text-muted)]">{k}</div>
                <div className="text-sm font-semibold mt-0.5">{v}</div>
              </div>
            ))}
          </div>
        </CrystalCard>

        <CrystalCard className="p-5 sm:p-6 space-y-4">
          <h2 className="text-base sm:text-lg font-semibold">
            {locale === 'bn' ? 'গাড়ির সুবিধাসমূহ' : 'Equipped Features'}
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {(features || []).map((f, i) => (
              <div key={i} className="glass-surface rounded-xl px-3.5 py-2.5 flex items-center gap-2.5 text-sm">
                <Check className="w-4 h-4 shrink-0 text-[var(--status-success-text)]" />
                <span>{f}</span>
              </div>
            ))}
          </div>
          {terms ? (
            <div className="pt-3 border-t border-[var(--glass-border-subtle)] space-y-1">
              <h3 className="text-xs uppercase tracking-wider text-[var(--text-muted)] font-semibold">
                {locale === 'bn' ? 'ভাড়ার শর্তাবলি' : 'Rental Terms'}
              </h3>
              <p className="text-xs sm:text-sm text-[var(--text-secondary)] leading-relaxed">
                {terms}
              </p>
            </div>
          ) : null}
        </CrystalCard>
      </div>

      {/* Right: Pricing Matrix & Live Availability Checker */}
      <div className="lg:col-span-5 space-y-5 lg:sticky lg:top-24 min-w-0">
        <CrystalCard elevated className="p-5 sm:p-6 space-y-4">
          <h2 className="text-base sm:text-lg font-semibold">
            {locale === 'bn' ? 'ভাড়ার হার (BDT ৳)' : 'Transparent Rate Structure (BDT)'}
          </h2>
          <div className="grid grid-cols-2 gap-2.5">
            <div className="glass-surface rounded-xl p-3">
              <div className="text-[11px] uppercase text-[var(--text-muted)]">Daily</div>
              <div className="text-lg font-bold">৳{vehicle.base_daily_rate_bdt.toLocaleString()}</div>
            </div>
            <div className="glass-surface rounded-xl p-3">
              <div className="text-[11px] uppercase text-[var(--text-muted)]">Weekly</div>
              <div className="text-lg font-bold">
                ৳{(vehicle.weekly_rate_bdt ?? vehicle.base_daily_rate_bdt * 6.5).toLocaleString()}
              </div>
            </div>
            <div className="glass-surface rounded-xl p-3">
              <div className="text-[11px] uppercase text-[var(--text-muted)]">Monthly</div>
              <div className="text-lg font-bold">
                ৳{(vehicle.monthly_rate_bdt ?? vehicle.base_daily_rate_bdt * 24).toLocaleString()}
              </div>
            </div>
            <div className="glass-surface rounded-xl p-3">
              <div className="text-[11px] uppercase text-[var(--text-muted)]">Security Deposit</div>
              <div className="text-lg font-bold">৳{vehicle.security_deposit_bdt.toLocaleString()}</div>
            </div>
          </div>

          {/* Live [pickup, return) Schedule Validator */}
          <div className="pt-3 border-t border-[var(--glass-border-subtle)] space-y-3">
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[var(--text-secondary)]">
              <CalendarCheck className="w-4 h-4" />
              <span>{locale === 'bn' ? 'প্রাপ্যতা ও মূল্য যাচাই' : 'Live Schedule & Quote Check'}</span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 gap-3">
              <CrystalField label={messages.home.pickupLabel}>
                <CrystalInput
                  type="datetime-local"
                  value={pickup}
                  onChange={(e) => setPickup(e.target.value)}
                />
              </CrystalField>
              <CrystalField label={messages.home.returnLabel}>
                <CrystalInput
                  type="datetime-local"
                  value={ret}
                  onChange={(e) => setRet(e.target.value)}
                />
              </CrystalField>
            </div>

            {checking ? (
              <div className="text-xs text-[var(--text-muted)]">Checking database locks...</div>
            ) : avail ? (
              avail.available ? (
                <div
                  style={{
                    backgroundColor: 'var(--status-success-bg)',
                    borderColor: 'var(--status-success-border)',
                    color: 'var(--status-success-text)',
                  }}
                  className="rounded-xl border p-3 text-xs space-y-1"
                >
                  <div className="flex items-center gap-2 font-semibold">
                    <CheckCircle2 className="w-4 h-4 shrink-0" />
                    <span>{messages.booking.availableMsg}</span>
                  </div>
                  {quote ? (
                    <div className="text-[var(--text-primary)] pt-1">
                      Estimated Rental: <strong>৳{quote.rental_total_bdt.toLocaleString()}</strong>{' '}
                      ({quote.duration_days} day{quote.duration_days > 1 ? 's' : ''}
                      {quote.extra_hours > 0 ? ` + ${quote.extra_hours}h` : ''})
                    </div>
                  ) : null}
                </div>
              ) : (
                <div
                  style={{
                    backgroundColor: 'var(--status-danger-bg)',
                    borderColor: 'var(--status-danger-border)',
                    color: 'var(--status-danger-text)',
                  }}
                  className="rounded-xl border p-3 text-xs space-y-1"
                >
                  <div className="flex items-center gap-2 font-semibold">
                    <ShieldAlert className="w-4 h-4 shrink-0" />
                    <span>{messages.booking.unavailableMsg}</span>
                  </div>
                  <div>{avail.reason}</div>
                  {avail.conflict_until ? (
                    <div>Available after: {new Date(avail.conflict_until).toLocaleString()}</div>
                  ) : null}
                </div>
              )
            ) : null}

            {avail?.available ? (
              <Link
                href={bookingHref}
                onClick={() =>
                  trackEvent('begin_checkout', {
                    item_id: vehicle.id,
                    item_name: vehicle.name_en,
                    value: quote?.rental_total_bdt ?? vehicle.base_daily_rate_bdt,
                    currency: 'BDT',
                  })
                }
                style={{
                  backgroundColor: 'var(--cta-primary-bg)',
                  color: 'var(--cta-primary-text)',
                  borderColor: 'var(--cta-primary-border)',
                }}
                className="crystal-sheen w-full min-h-[48px] rounded-xl border flex items-center justify-center gap-2 text-sm font-semibold transition-transform hover:-translate-y-0.5 active:scale-[0.98]"
              >
                <span>{messages.cars.bookVehicle}</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
            ) : (
              <button
                type="button"
                disabled
                className="glass-surface w-full min-h-[48px] rounded-xl flex items-center justify-center text-sm font-medium opacity-50 cursor-not-allowed"
              >
                {locale === 'bn' ? 'অন্য তারিখ নির্বাচন করুন' : 'Select Available Dates to Book'}
              </button>
            )}

            <div className="flex flex-wrap items-center gap-2 pt-1">
              <BkashLogo className="h-6 scale-95" />
              <NagadLogo className="h-6 scale-95" />
              <RocketLogo className="h-6 scale-95" />
            </div>

            <div className="flex items-center gap-2 text-[11px] text-[var(--text-muted)]">
              <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
              <span>{messages.booking.guestBadge}</span>
            </div>
          </div>
        </CrystalCard>
      </div>
    </div>
  );
}
