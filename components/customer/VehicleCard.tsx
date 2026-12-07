'use client';

import React from 'react';
import Link from 'next/link';
import { motion } from 'framer-motion';
import { Briefcase, Fuel, Gauge, ShieldCheck, Users } from 'lucide-react';
import { formatDhakaDateTime } from '@/lib/date/dhaka';
import { useApp } from '@/components/providers/AppProvider';
import { CrystalBadge, CrystalCard, type BadgeTone } from '@/components/glass/CrystalCard';
import type { Vehicle } from '@/types';

const STATUS_TONE: Record<NonNullable<Vehicle['effective_status']>, BadgeTone> = {
  available: 'success',
  rented: 'warning',
  temporarily_unavailable: 'danger',
  maintenance: 'danger',
  pending_hold: 'warning',
  archived: 'neutral',
};

export function VehicleCard({
  vehicle,
  pickupParam,
  returnParam,
}: {
  vehicle: Vehicle;
  pickupParam?: string;
  returnParam?: string;
}) {
  const { locale, messages } = useApp();
  const name = locale === 'bn' ? vehicle.name_bn : vehicle.name_en;
  const primaryImage = vehicle.images?.[0]?.url || '/images/cars/axio-main.webp';
  const statusKey = vehicle.effective_status || 'available';
  const statusLabel = messages.cars.status[statusKey] || statusKey;
  const bookDisabled = statusKey !== 'available';

  const query =
    pickupParam && returnParam
      ? `?pickup=${encodeURIComponent(pickupParam)}&return=${encodeURIComponent(returnParam)}`
      : '';

  return (
    <motion.div
      initial={{ opacity: 0, y: 18, scale: 0.98 }}
      whileInView={{ opacity: 1, y: 0, scale: 1 }}
      viewport={{ once: true, amount: 0.08 }}
      whileHover={{ y: -6, scale: 1.012 }}
      transition={{ type: 'spring', stiffness: 340, damping: 24 }}
      className="h-full"
    >
      <CrystalCard interactive className="flex flex-col h-full overflow-hidden">
        {/* Studio Image Frame with Strict 16:9 Ratio */}
        <Link href={`/cars/${vehicle.slug}${query}`} className="block relative aspect-video w-full overflow-hidden bg-black/40 group">
          <img
            src={primaryImage}
            alt={`${name} — ${vehicle.brand} ${vehicle.year} Car Rental in Bangladesh`}
            loading="lazy"
            decoding="async"
            className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-[1.06]"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-transparent to-black/20 pointer-events-none" />
          <div className="absolute top-3 left-3 right-3 flex items-center justify-between gap-2">
            <span className="skeuo-bezel rounded-full px-2.5 py-1 text-[11px] font-medium uppercase tracking-wider">
              {vehicle.category} • {vehicle.year}
            </span>
            <CrystalBadge tone={STATUS_TONE[statusKey]}>
              <span
                className={`w-1.5 h-1.5 rounded-full bg-current ${
                  statusKey === 'available' ? 'animate-pulse' : ''
                }`}
              />
              {statusLabel}
            </CrystalBadge>
          </div>
        </Link>

      {/* Card Body */}
      <div className="p-4 sm:p-5 flex-1 flex flex-col justify-between gap-4">
        <div className="space-y-3">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <h3 className="text-lg sm:text-2xl font-semibold tracking-tight">
                {name}
              </h3>
              <p className="text-xs text-[var(--text-muted)] truncate">
                {vehicle.brand} • {vehicle.model}
              </p>
            </div>
            <div className="text-right shrink-0">
              <div className="text-base sm:text-xl font-bold tracking-tight tabular-nums">
                ৳{vehicle.base_daily_rate_bdt.toLocaleString()}
              </div>
              <div className="text-[11px] text-[var(--text-muted)]">{messages.cars.perDay}</div>
            </div>
          </div>

          {/* Key Specs Row */}
          <div className="grid grid-cols-3 gap-2 pt-1">
            <div className="glass-surface rounded-xl px-2.5 py-2 flex items-center gap-1.5 text-xs">
              <Users className="w-3.5 h-3.5 text-[var(--text-muted)] shrink-0" />
              <span className="truncate">{vehicle.seats} {messages.cars.seats}</span>
            </div>
            <div className="glass-surface rounded-xl px-2.5 py-2 flex items-center gap-1.5 text-xs">
              <Briefcase className="w-3.5 h-3.5 text-[var(--text-muted)] shrink-0" />
              <span className="truncate">{vehicle.luggage_capacity} {messages.cars.luggage}</span>
            </div>
            <div className="glass-surface rounded-xl px-2.5 py-2 flex items-center gap-1.5 text-xs">
              <Fuel className="w-3.5 h-3.5 text-[var(--text-muted)] shrink-0" />
              <span className="truncate capitalize">{vehicle.fuel_type}</span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[var(--text-secondary)]">
            <span className="inline-flex items-center gap-1">
              <Gauge className="w-3.5 h-3.5" />
              <span className="uppercase">{vehicle.transmission}</span>
            </span>
            {vehicle.chauffeur_available ? (
              <span className="inline-flex items-center gap-1">
                <ShieldCheck className="w-3.5 h-3.5" />
                <span>{locale === 'bn' ? 'শোফার উপলব্ধ' : 'Chauffeur Ready'}</span>
              </span>
            ) : null}
          </div>

          {vehicle.unavailable_until && statusKey !== 'available' ? (
            <p className="text-xs text-[var(--status-warning-text)]">
              {locale === 'bn' ? 'প্রাপ্য হবে:' : 'Available after:'}{' '}
              {formatDhakaDateTime(vehicle.unavailable_until)}
            </p>
          ) : null}
        </div>

        {/* Actions */}
        <div className="grid grid-cols-2 gap-2 pt-2 border-t border-[var(--glass-border-subtle)]">
          <Link
            href={`/cars/${vehicle.slug}${query}`}
            className="glass-interactive crystal-sheen min-h-[44px] rounded-xl px-3 flex items-center justify-center text-xs font-medium text-center active:scale-95 transition-transform"
          >
            {messages.cars.viewDetails}
          </Link>
          {bookDisabled ? (
            <Link
              href={`/cars/${vehicle.slug}${query}`}
              className="glass-surface min-h-[44px] rounded-xl px-3 flex items-center justify-center text-xs font-medium text-[var(--text-muted)] text-center"
            >
              {locale === 'bn' ? 'সময়সূচি দেখুন' : 'Check Dates'}
            </Link>
          ) : (
            <Link
              href={`/booking/${vehicle.id}${query}`}
              style={{
                backgroundColor: 'var(--cta-primary-bg)',
                color: 'var(--cta-primary-text)',
                borderColor: 'var(--cta-primary-border)',
              }}
              className="crystal-sheen min-h-[44px] rounded-xl border px-3 flex items-center justify-center text-xs font-semibold text-center transition-all hover:-translate-y-0.5 active:scale-95"
            >
              {messages.cars.bookVehicle}
            </Link>
          )}
        </div>
      </div>
    </CrystalCard>
    </motion.div>
  );
}
