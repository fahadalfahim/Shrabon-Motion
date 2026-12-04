import React from 'react';
import { notFound } from 'next/navigation';
import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';
import { getRequestLocale, getMessages } from '@/lib/i18n/server';
import { loadPublicCms } from '@/lib/cms/public-data';
import { getVehicleBySlugOrId } from '@/modules/cars/service';
import { BookingWizardClient } from '@/components/customer/BookingWizardClient';

export const dynamic = 'force-dynamic';

function toLocalInput(iso?: string): string | undefined {
  if (!iso) return undefined;
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return undefined;
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export default async function BookingPage({
  params,
  searchParams,
}: {
  params: Promise<{ carId: string }>;
  searchParams: Promise<{ pickup?: string; return?: string }>;
}) {
  const { carId } = await params;
  const sp = await searchParams;
  const locale = await getRequestLocale();
  const t = getMessages(locale);
  const cms = await loadPublicCms(locale);

  const vehicle = await getVehicleBySlugOrId(carId);
  if (!vehicle || vehicle.operational_status === 'archived') {
    notFound();
  }

  return (
    <div className="px-3 sm:px-6 pt-6 pb-14">
      <div className="mx-auto max-w-7xl space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="space-y-1">
            <Link
              href={`/cars/${vehicle.slug}`}
              className="glass-interactive inline-flex items-center gap-2 min-h-[40px] px-3 rounded-xl text-xs font-medium mb-2"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>Back to Vehicle</span>
            </Link>
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">{t.booking.title}</h1>
          </div>
        </div>

        <BookingWizardClient
          vehicle={vehicle}
          initialPickup={toLocalInput(sp.pickup)}
          initialReturn={toLocalInput(sp.return)}
          defaultPickupLocations={cms.bookingSettings.defaultPickupLocations}
          bookingSettings={cms.bookingSettings}
        />
      </div>
    </div>
  );
}
