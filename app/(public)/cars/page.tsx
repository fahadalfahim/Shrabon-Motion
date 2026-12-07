import React from 'react';
import { toDhakaInputValue } from '@/lib/date/dhaka';
import { getRequestLocale, getMessages } from '@/lib/i18n/server';
import { isDatabaseReady } from '@/lib/db/postgres';
import { listVehicles } from '@/modules/cars/service';
import { CrystalBadge, CrystalCard } from '@/components/glass/CrystalCard';
import { MotionReveal } from '@/components/motion/SkeuoMotionPrimitives';
import { FleetCatalogClient } from '@/components/customer/FleetCatalogClient';
import { buildCanonicalMetadata } from '@/lib/seo/metadata';

export const dynamic = 'force-dynamic';

export const metadata = buildCanonicalMetadata({
  title: 'Car Rental Fleet in Dhaka & Bangladesh',
  description:
    'Browse verified executive sedans, 7-seater hybrid MPVs, and SUVs from Ventures Travel with transparent BDT daily, weekly, and monthly rates.',
  path: '/cars',
});

export default async function CarsPage({
  searchParams,
}: {
  searchParams: Promise<{ pickup?: string; return?: string; onlyAvailable?: string }>;
}) {
  const locale = await getRequestLocale();
  const t = getMessages(locale);
  const sp = await searchParams;

  const pickupDt = sp.pickup ? new Date(sp.pickup) : undefined;
  const returnDt = sp.return ? new Date(sp.return) : undefined;
  const onlyAvailable = sp.onlyAvailable === 'true';

  const vehicles = (await isDatabaseReady())
    ? await listVehicles({
        pickupDatetime: pickupDt && !Number.isNaN(pickupDt.getTime()) ? pickupDt : undefined,
        returnDatetime: returnDt && !Number.isNaN(returnDt.getTime()) ? returnDt : undefined,
        onlyAvailableForRange: onlyAvailable,
      })
    : [];

  return (
    <div className="px-3 sm:px-6 pt-6 sm:pt-10 pb-12">
      <div className="mx-auto max-w-7xl space-y-6">
        <MotionReveal>
          <div className="space-y-1.5">
            <h1 className="text-2xl sm:text-4xl font-bold tracking-tight">{t.cars.pageTitle}</h1>
            <p className="text-sm sm:text-base text-[var(--text-secondary)] max-w-2xl">
              {t.cars.pageSubtitle}
            </p>
          </div>
        </MotionReveal>

        <MotionReveal delay={0.08}>
          <FleetCatalogClient
            initialVehicles={vehicles}
            initialPickup={toDhakaInputValue(sp.pickup)}
            initialReturn={toDhakaInputValue(sp.return)}
            initialOnlyAvailable={onlyAvailable}
          />
        </MotionReveal>
      </div>
    </div>
  );
}
