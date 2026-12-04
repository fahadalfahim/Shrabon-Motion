import React from 'react';
import { getRequestLocale, getMessages } from '@/lib/i18n/server';
import { loadPublicCms } from '@/lib/cms/public-data';
import { FaqAccordion } from '@/components/customer/FaqAccordion';
import { CrystalBadge } from '@/components/glass/CrystalCard';

export const dynamic = 'force-dynamic';

export default async function FaqPage() {
  const locale = await getRequestLocale();
  const t = getMessages(locale);
  const cms = await loadPublicCms(locale);

  return (
    <div className="px-3 sm:px-6 pt-8 pb-16">
      <div className="mx-auto max-w-3xl space-y-6">
        <div className="space-y-2">
          <CrystalBadge tone="info">{cms.brand.name}</CrystalBadge>
          <h1 className="text-2xl sm:text-4xl font-bold tracking-tight">{t.home.faqTitle}</h1>
        </div>
        <FaqAccordion items={cms.faq.items} />
      </div>
    </div>
  );
}
