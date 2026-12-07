import React from 'react';
import { notFound } from 'next/navigation';
import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';
import { getVehicleBySlugOrId } from '@/modules/cars/service';
import { VehicleDetailClient } from '@/components/customer/VehicleDetailClient';
import { APP_URL, buildCanonicalMetadata } from '@/lib/seo/metadata';
import type { Metadata } from 'next';

export const dynamic = 'force-dynamic';

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const vehicle = await getVehicleBySlugOrId(slug);
  if (!vehicle || vehicle.operational_status === 'archived') {
    return buildCanonicalMetadata({
      title: 'Vehicle Not Found',
      description: 'Explore verified vehicles at Ventures Travel.',
      path: `/cars/${encodeURIComponent(slug)}`,
      noIndex: true,
    });
  }
  const primaryImage = vehicle.images?.[0]?.url || '/images/og-cover.png';
  return buildCanonicalMetadata({
    title: `${vehicle.name_en} (${vehicle.year}) Car Rental in Dhaka`,
    description: `Rent ${vehicle.name_en} (${vehicle.year}) in Bangladesh from Ventures Travel at ৳${vehicle.base_daily_rate_bdt.toLocaleString()}/day. ${vehicle.seats} seats, ${vehicle.fuel_type}, ${vehicle.transmission}. Instant availability & BDT pricing.`,
    path: `/cars/${vehicle.slug}`,
    image: primaryImage,
  });
}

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

  const primaryImg = vehicle.images?.[0]?.url || '/images/cars/axio-main.webp';
  const productLd = {
    '@context': 'https://schema.org',
    '@type': 'Product',
    name: `${vehicle.name_en} (${vehicle.year}) — Ventures Travel`,
    description: vehicle.description_en || `${vehicle.name_en} executive car rental in Dhaka, Bangladesh.`,
    brand: { '@type': 'Brand', name: vehicle.brand },
    image: `${APP_URL}${primaryImg}`,
    offers: {
      '@type': 'Offer',
      url: `${APP_URL}/cars/${vehicle.slug}`,
      priceCurrency: 'BDT',
      price: vehicle.base_daily_rate_bdt,
      availability:
        vehicle.effective_status === 'available'
          ? 'https://schema.org/InStock'
          : 'https://schema.org/LimitedAvailability',
      seller: { '@type': 'Organization', name: 'Ventures Travel' },
    },
  };

  return (
    <div className="px-3 sm:px-6 pt-6 pb-12">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(productLd).replace(/</g, '\\u003c'),
        }}
      />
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
