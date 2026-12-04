import React from 'react';
import { notFound } from 'next/navigation';
import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';
import { getVehicleBySlugOrId } from '@/modules/cars/service';
import { VehicleDetailClient } from '@/components/customer/VehicleDetailClient';

export const dynamic = 'force-dynamic';

function toLocalInput(iso?: string): string | undefined {
  if (!iso) return undefined;
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return undefined;
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export default async function VehicleDetailsPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ pickup?: string; return?: string }>;
}) {
  const { slug } = await params;
  const sp = await searchParams;
  const vehicle = await getVehicleBySlugOrId(slug);
  if (!vehicle || vehicle.operational_status === 'archived') {
    notFound();
  }

  return (
    <div className="px-3 sm:px-6 pt-6 pb-12">
      <div className="mx-auto max-w-7xl space-y-5">
        <Link
          href="/cars"
          className="glass-interactive inline-flex items-center gap-2 min-h-[40px] px-3.5 rounded-xl text-xs font-medium"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back to Fleet</span>
        </Link>

        <VehicleDetailClient
          vehicle={vehicle}
          initialPickup={toLocalInput(sp.pickup)}
          initialReturn={toLocalInput(sp.return)}
        />
      </div>
    </div>
  );
}
