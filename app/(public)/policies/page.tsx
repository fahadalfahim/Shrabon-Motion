import React from 'react';
import { getRequestLocale } from '@/lib/i18n/server';
import { loadPublicCms } from '@/lib/cms/public-data';
import { CrystalBadge, CrystalCard } from '@/components/glass/CrystalCard';

export const dynamic = 'force-dynamic';

export default async function PoliciesPage() {
  const locale = await getRequestLocale();
  const cms = await loadPublicCms(locale);

  return (
    <div className="px-3 sm:px-6 pt-8 pb-16">
      <div className="mx-auto max-w-4xl space-y-6">
        <div className="space-y-1.5">
          <CrystalBadge tone="info">{cms.brand.name}</CrystalBadge>
          <h1 className="text-2xl sm:text-4xl font-bold tracking-tight">
            {locale === 'bn' ? 'ভাড়ার নীতিমালা ও গোপনীয়তা' : 'Rental Policies & Guest Privacy'}
          </h1>
        </div>

        <CrystalCard elevated className="p-6 sm:p-8 space-y-3">
          <h2 className="text-lg sm:text-xl font-semibold">{cms.policies.termsTitle}</h2>
          <p className="text-sm text-[var(--text-secondary)] whitespace-pre-line leading-relaxed">
            {cms.policies.termsBody}
          </p>
        </CrystalCard>

        <CrystalCard className="p-6 sm:p-8 space-y-3">
          <h2 className="text-lg sm:text-xl font-semibold">{cms.policies.privacyTitle}</h2>
          <p className="text-sm text-[var(--text-secondary)] whitespace-pre-line leading-relaxed">
            {cms.policies.privacyBody}
          </p>
        </CrystalCard>
      </div>
    </div>
  );
}
