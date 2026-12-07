import React from 'react';
import { getRequestLocale } from '@/lib/i18n/server';
import { loadPublicCms } from '@/lib/cms/public-data';
import { CrystalBadge, CrystalCard } from '@/components/glass/CrystalCard';
import { buildCanonicalMetadata } from '@/lib/seo/metadata';

export const dynamic = 'force-dynamic';

export const metadata = buildCanonicalMetadata({
  title: 'Terms & Conditions, Privacy Policy & Cookie Notice',
  description:
    'Read Ventures Travel rental terms, security deposit refund rules, guest privacy policy, and cookie consent disclosures in Bangladesh.',
  path: '/policies',
});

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

        <CrystalCard className="p-6 sm:p-8 space-y-3">
          <h2 className="text-lg sm:text-xl font-semibold">
            {locale === 'bn' ? 'কুকি, গুগল অ্যানালিটিক্স ও তথ্য নিরাপত্তা' : 'Cookies, Analytics & Security Notice'}
          </h2>
          <p className="text-sm text-[var(--text-secondary)] leading-relaxed">
            {locale === 'bn'
              ? 'আমরা ভাষা ও থিম সংরক্ষণের জন্য প্রয়োজনীয় স্টোরেজ ব্যবহার করি এবং আপনার সম্মতি পেলে সাইটের গতি ও বুকিং অভিজ্ঞতা উন্নত করতে Google Analytics (GA4) ব্যবহার করি। সকল বুকিং অনুরোধ HTTPS/TLS এনক্রিপশন ও অ্যান্টি-স্প্যাম সুরক্ষায় সুরক্ষিত থাকে।'
              : 'Ventures Travel uses strictly necessary browser storage for language and theme preferences, plus optional Google Analytics (GA4) only when consented via our Cookie Banner. All forms are protected by HTTPS encryption, server-side validation, and automated spam rate limiting.'}
          </p>
        </CrystalCard>
      </div>
    </div>
  );
}
