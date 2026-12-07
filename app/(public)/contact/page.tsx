import React from 'react';
import { Clock, Mail, MapPin, MessageCircle, Phone } from 'lucide-react';
import { getRequestLocale } from '@/lib/i18n/server';
import { loadPublicCms } from '@/lib/cms/public-data';
import { CrystalBadge, CrystalCard } from '@/components/glass/CrystalCard';
import { TrackedExternalLink } from '@/components/analytics/TrackedExternalLink';
import { buildCanonicalMetadata } from '@/lib/seo/metadata';

export const dynamic = 'force-dynamic';

export const metadata = buildCanonicalMetadata({
  title: 'Contact Ventures Travel — Khilkhet, Dhaka',
  description:
    'Contact Ventures Travel Founder & CEO Syed Rasekul Islam at Lake City Concord Shopping Complex, Khilkhet, Dhaka 1229. Phone/WhatsApp: +880 1760-366666, Email: info@venturestravel.com.',
  path: '/contact',
});

export default async function ContactPage() {
  const locale = await getRequestLocale();
  const cms = await loadPublicCms(locale);
  const whatsappHref = `https://wa.me/${cms.brand.whatsapp.replace(/[^\d]/g, '')}`;

  return (
    <div className="px-3 sm:px-6 pt-8 pb-16">
      <div className="mx-auto max-w-4xl space-y-6">
        <div className="space-y-1.5">
          <CrystalBadge tone="info">{cms.brand.name}</CrystalBadge>
          <h1 className="text-2xl sm:text-4xl font-bold tracking-tight">
            {locale === 'bn' ? 'যোগাযোগ ও কনসিয়ার্জ ডেস্ক' : 'Concierge & Dispatch Contact'}
          </h1>
          <p className="text-sm text-[var(--text-secondary)]">
            {locale === 'bn'
              ? 'সরাসরি কল, হোয়াটসঅ্যাপ কিংবা খিলক্ষেত অফিসে যোগাযোগ করুন।'
              : 'Reach Founder & CEO Syed Rasekul Islam and our Khilkhet operations desk by phone, email, or WhatsApp.'}
          </p>
        </div>

        <CrystalCard elevated className="p-5 sm:p-6 flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="text-xs uppercase tracking-wider text-[var(--text-muted)]">
              {cms.brand.founderTitle || 'Founder & CEO'}
            </div>
            <div className="text-lg sm:text-xl font-bold tracking-tight mt-0.5">
              {cms.brand.founderName || 'Syed Rasekul Islam'}
            </div>
          </div>
          <div className="text-xs sm:text-sm text-[var(--text-secondary)]">
            <span className="font-semibold">Facebook / Instagram:</span>{' '}
            {cms.brand.socialHandle || 'VENTURES TRAVEL'}
          </div>
        </CrystalCard>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <CrystalCard elevated className="p-5 sm:p-6 space-y-2">
            <Phone className="w-5 h-5" />
            <div className="text-xs uppercase text-[var(--text-muted)]">Phone</div>
            <div className="text-lg font-semibold">{cms.brand.phone}</div>
          </CrystalCard>

          <CrystalCard elevated className="p-5 sm:p-6 space-y-2">
            <Mail className="w-5 h-5" />
            <div className="text-xs uppercase text-[var(--text-muted)]">Email</div>
            <div className="text-lg font-semibold break-all">{cms.brand.email}</div>
          </CrystalCard>

          <CrystalCard className="p-5 sm:p-6 space-y-2">
            <MapPin className="w-5 h-5" />
            <div className="text-xs uppercase text-[var(--text-muted)]">Hub Address</div>
            <div className="text-sm text-[var(--text-secondary)]">{cms.brand.address}</div>
          </CrystalCard>

          <CrystalCard className="p-5 sm:p-6 space-y-2">
            <Clock className="w-5 h-5" />
            <div className="text-xs uppercase text-[var(--text-muted)]">Operating Hours</div>
            <div className="text-sm text-[var(--text-secondary)]">{cms.brand.hours}</div>
          </CrystalCard>
        </div>

        <CrystalCard elevated className="p-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div>
            <h2 className="text-lg font-semibold">Instant WhatsApp Coordination</h2>
            <p className="text-xs sm:text-sm text-[var(--text-secondary)]">
              Direct dispatch assistance for airport arrivals, corporate packages, and itinerary edits.
            </p>
          </div>
          <TrackedExternalLink
            href={whatsappHref}
            eventName="whatsapp_click"
            eventParams={{ location: 'contact_page' }}
            style={{
              backgroundColor: 'var(--cta-primary-bg)',
              color: 'var(--cta-primary-text)',
            }}
            className="min-h-[46px] px-5 rounded-xl inline-flex items-center gap-2 text-sm font-semibold shrink-0"
          >
            <MessageCircle className="w-4 h-4" />
            <span>Message on WhatsApp</span>
          </TrackedExternalLink>
        </CrystalCard>
      </div>
    </div>
  );
}
