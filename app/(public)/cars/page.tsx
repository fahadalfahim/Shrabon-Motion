import React from 'react';
import { getRequestLocale, getMessages } from '@/lib/i18n/server';
import { isDatabaseConfigured } from '@/lib/db/postgres';
import { listVehicles } from '@/modules/cars/service';
import { FleetCatalogClient } from '@/components/customer/FleetCatalogClient';

export const dynamic = 'force-dynamic';

function toLocalInputString(iso?: string): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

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

  const vehicles = isDatabaseConfigured()
    ? await listVehicles({
        pickupDatetime: pickupDt && !Number.isNaN(pickupDt.getTime()) ? pickupDt : undefined,
        returnDatetime: returnDt && !Number.isNaN(returnDt.getTime()) ? returnDt : undefined,
        onlyAvailableForRange: onlyAvailable,
      })
    : [];

  return (
    <div className="px-3 sm:px-6 pt-6 sm:pt-10 pb-12">
      <div className="mx-auto max-w-7xl space-y-6">
        <div className="space-y-1.5">
          <h1 className="text-2xl sm:text-4xl font-bold tracking-tight">{t.cars.pageTitle}</h1>
          <p className="text-sm sm:text-base text-[var(--text-secondary)] max-w-2xl">
            {t.cars.pageSubtitle}
          </p>
        </div>

        <FleetCatalogClient
          initialVehicles={vehicles}
          initialPickup={toLocalInputString(sp.pickup)}
          initialReturn={toLocalInputString(sp.return)}
          initialOnlyAvailable={onlyAvailable}
        />
      </div>
    </div>
  );
}
