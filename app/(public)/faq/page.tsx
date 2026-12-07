import React from 'react';
import { getRequestLocale, getMessages } from '@/lib/i18n/server';
import { loadPublicCms } from '@/lib/cms/public-data';
import { FaqAccordion } from '@/components/customer/FaqAccordion';
import { CrystalBadge } from '@/components/glass/CrystalCard';
import { APP_URL, buildCanonicalMetadata } from '@/lib/seo/metadata';

export const dynamic = 'force-dynamic';

export const metadata = buildCanonicalMetadata({
  title: 'Car Rental FAQ — Dhaka & Bangladesh',
  description:
    'Answers to frequent questions on Ventures Travel car rentals in Bangladesh: guest booking without accounts, bKash/Nagad/Rocket payments, airport pickups, and security deposits.',
  path: '/faq',
});

export default async function FaqPage() {
  const locale = await getRequestLocale();
  const t = getMessages(locale);
  const cms = await loadPublicCms(locale);

  const faqSchema =
    cms.faq.items.length > 0
      ? {
          '@context': 'https://schema.org',
          '@type': 'FAQPage',
          url: `${APP_URL}/faq`,
          mainEntity: cms.faq.items.map((item) => ({
            '@type': 'Question',
            name: item.q,
            acceptedAnswer: { '@type': 'Answer', text: item.a },
          })),
        }
      : null;

  return (
    <div className="px-3 sm:px-6 pt-8 pb-16">
      {faqSchema ? (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: JSON.stringify(faqSchema).replace(/</g, '\\u003c'),
          }}
        />
      ) : null}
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
