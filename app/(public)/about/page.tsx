import React from 'react';
import Link from 'next/link';
import { ShieldCheck } from 'lucide-react';
import { getRequestLocale } from '@/lib/i18n/server';
import { loadPublicCms } from '@/lib/cms/public-data';
import { CrystalBadge, CrystalCard } from '@/components/glass/CrystalCard';
import { buildCanonicalMetadata } from '@/lib/seo/metadata';

export const dynamic = 'force-dynamic';

export const metadata = buildCanonicalMetadata({
  title: 'About Ventures Travel — Khilkhet, Dhaka',
  description:
    'Learn about Ventures Travel, led by Founder & CEO Syed Rasekul Islam at Lake City Concord Shopping Complex, Khilkhet, Dhaka — executive car rental & travel across Bangladesh.',
  path: '/about',
});

export default async function AboutPage() {
  const locale = await getRequestLocale();
  const cms = await loadPublicCms(locale);

  return (
    <div className="px-3 sm:px-6 pt-8 pb-16">
      <div className="mx-auto max-w-5xl space-y-8">
        <CrystalCard elevated className="p-6 sm:p-10 space-y-4">
          <CrystalBadge tone="info">{cms.brand.name}</CrystalBadge>
          <h1 className="text-2xl sm:text-4xl font-bold tracking-tight">{cms.about.title}</h1>
          <p className="text-sm sm:text-base text-[var(--text-secondary)] leading-relaxed">
            {cms.about.story}
          </p>
          <div className="pt-2">
            <Link
              href="/cars"
              style={{
                backgroundColor: 'var(--cta-primary-bg)',
                color: 'var(--cta-primary-text)',
              }}
              className="min-h-[44px] px-5 rounded-xl inline-flex items-center text-sm font-semibold"
            >
              {locale === 'bn' ? 'গাড়ি দেখুন' : 'Inspect Fleet'}
            </Link>
          </div>
        </CrystalCard>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {cms.about.pillars.map((p, idx) => (
            <CrystalCard key={idx} className="p-5 sm:p-6 space-y-2">
              <div className="flex items-center gap-2 font-semibold">
                <ShieldCheck className="w-4 h-4 shrink-0" />
                <span>{p.title}</span>
              </div>
              <p className="text-sm text-[var(--text-secondary)] leading-relaxed">{p.desc}</p>
            </CrystalCard>
          ))}
        </div>
      </div>
    </div>
  );
}
