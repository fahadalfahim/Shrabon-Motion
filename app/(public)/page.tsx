import React from 'react';
import styles from './home.module.css';
import Link from 'next/link';
import {
  ArrowRight,
  CalendarCheck,
  CheckCircle2,
  Lock,
  MessageCircle,
  Shield,
  Sparkles,
} from 'lucide-react';
import { getRequestLocale, getMessages } from '@/lib/i18n/server';
import { loadPublicCms } from '@/lib/cms/public-data';
import { isDatabaseReady } from '@/lib/db/postgres';
import { listVehicles } from '@/modules/cars/service';
import { CrystalBadge, CrystalCard } from '@/components/glass/CrystalCard';
import { VehicleCard } from '@/components/customer/VehicleCard';
import { AvailabilitySearchBar } from '@/components/customer/AvailabilitySearchBar';
import { FaqAccordion } from '@/components/customer/FaqAccordion';
import {
  MotionReveal,
  MotionStaggerGrid,
  MotionStaggerItem,
} from '@/components/motion/SkeuoMotionPrimitives';
import { BkashLogo, NagadLogo, RocketLogo } from '@/components/payments/PaymentMethodIcons';
import { TrackedExternalLink } from '@/components/analytics/TrackedExternalLink';
import { APP_URL, buildCanonicalMetadata } from '@/lib/seo/metadata';

export const dynamic = 'force-dynamic';

export const metadata = buildCanonicalMetadata({
  title: 'Ventures Travel — Car Rental & Travel Services Across Bangladesh',
  description:
    'Ventures Travel (Khilkhet, Dhaka) — Your Journey. Your Freedom. Executive car rental, chauffeur-driven sedans, 7-seater MPVs, and SUVs across Bangladesh with instant availability and BDT booking.',
  path: '/',
  absoluteTitle: true,
});

export default async function HomePage() {
  const locale = await getRequestLocale();
  const t = getMessages(locale);
  const cms = await loadPublicCms(locale);
  const vehicles = (await isDatabaseReady()) ? await listVehicles({ includeArchived: false }) : [];
  const featured = vehicles.filter((v) => v.is_featured).slice(0, 4);
  const displayFleet = featured.length > 0 ? featured : vehicles.slice(0, 4);
  const whatsappHref = `https://wa.me/${cms.brand.whatsapp.replace(/[^\d]/g, '')}`;

  const useCampaignImage = !cms.hero.heroImage || cms.hero.heroImage === '/images/hero-car.webp';

  const structuredData = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': ['Organization', 'AutoRental', 'LocalBusiness'],
        '@id': `${APP_URL}/#organization`,
        name: 'Ventures Travel',
        alternateName: ['Ventures Travel Bangladesh', 'Ventures'],
        slogan: 'Your Journey. Your Freedom.',
        description:
          'Ventures Travel provides executive car rental, chauffeur service, airport transfers, and intercity travel services across Dhaka and all Bangladesh.',
        url: APP_URL,
        logo: `${APP_URL}/images/brand-logo.png`,
        image: `${APP_URL}/images/og-cover.png`,
        telephone: '+8801760366666',
        email: 'info@venturestravel.com',
        priceRange: '৳৳',
        currenciesAccepted: 'BDT',
        paymentAccepted: 'Cash, bKash, Nagad, DBBL Rocket, Bank Transfer',
        founder: {
          '@type': 'Person',
          name: 'Syed Rasekul Islam',
          jobTitle: 'Founder & CEO',
        },
        address: {
          '@type': 'PostalAddress',
          streetAddress: 'Lake City Concord Shopping Complex, Khilkhet',
          addressLocality: 'Dhaka',
          postalCode: '1229',
          addressCountry: 'BD',
        },
        areaServed: {
          '@type': 'Country',
          name: 'Bangladesh',
        },
        openingHoursSpecification: [
          {
            '@type': 'OpeningHoursSpecification',
            dayOfWeek: [
              'Monday',
              'Tuesday',
              'Wednesday',
              'Thursday',
              'Friday',
              'Saturday',
              'Sunday',
            ],
            opens: '07:00',
            closes: '23:30',
          },
        ],
        contactPoint: {
          '@type': 'ContactPoint',
          telephone: '+8801760366666',
          contactType: 'customer service',
          areaServed: 'BD',
          availableLanguage: ['English', 'Bengali'],
        },
      },
      {
        '@type': 'WebSite',
        '@id': `${APP_URL}/#website`,
        url: APP_URL,
        name: 'Ventures Travel',
        description: 'Your Journey. Your Freedom. Car Rental & Travel Services Across Bangladesh',
        publisher: { '@id': `${APP_URL}/#organization` },
        potentialAction: {
          '@type': 'SearchAction',
          target: `${APP_URL}/cars?search={search_term_string}`,
          'query-input': 'required name=search_term_string',
        },
      },
      ...(cms.faq.items.length > 0
        ? [
            {
              '@type': 'FAQPage',
              '@id': `${APP_URL}/#faq`,
              mainEntity: cms.faq.items.map((item) => ({
                '@type': 'Question',
                name: item.q,
                acceptedAnswer: {
                  '@type': 'Answer',
                  text: item.a,
                },
              })),
            },
          ]
        : []),
    ],
  };

  return (
    <div className={styles.home}>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(structuredData).replace(/</g, '\\u003c'),
        }}
      />
      <section className="px-3 sm:px-6 pt-4 sm:pt-6">
        <div className="mx-auto max-w-7xl">
          <div className={styles.hero}>
            <picture className={styles.scene}>
              {useCampaignImage && <source media="(max-width: 899px)" srcSet="/images/metro-night-mobile.webp" />}
              <img
                src={useCampaignImage ? '/images/metro-night.webp' : cms.hero.heroImage}
                alt="Ventures Travel executive car rental and chauffeur services across Dhaka and Bangladesh"
                fetchPriority="high"
                decoding="async"
              />
            </picture>
            <div className={styles.intro}>
              <p className={styles.eyebrow}>{cms.hero.eyebrow}</p>
              <h1>{cms.hero.title}</h1>
              <p className={styles.description}>{cms.hero.subtitle}</p>
              <div className={styles.actions}>
                <Link href="/cars">{cms.hero.primaryCta}<ArrowRight size={17} /></Link>
                <TrackedExternalLink
                  href={whatsappHref}
                  eventName="whatsapp_click"
                  eventParams={{ location: 'home_hero' }}
                >
                  <MessageCircle size={17} />{t.nav.whatsapp}
                </TrackedExternalLink>
              </div>
            </div>
          </div>
          <div className={styles.tripBar}>
            <AvailabilitySearchBar />
          </div>
          <div className={styles.details}>
            {cms.hero.stats.length > 0 && (
              <dl className={styles.stats}>
                {cms.hero.stats.map((stat) => (
                  <div key={stat.label}>
                    <dt>{stat.label}</dt>
                    <dd>{stat.value}</dd>
                  </div>
                ))}
              </dl>
            )}
            <div className={styles.payments}>
              <span>{locale === 'bn' ? 'গেস্ট বুকিং' : 'Guest booking'}</span>
              <div className="flex items-center gap-2"><BkashLogo /><NagadLogo /><RocketLogo /></div>
            </div>
          </div>
        </div>
      </section>

      {/* SECTION 02: STEP 01 — CURATED EXECUTIVE FLEET */}
      <section className="px-3 sm:px-6">
        <div className="mx-auto max-w-7xl space-y-6">
          <MotionReveal>
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
              <div className="space-y-2">
                <h2 className="text-2xl sm:text-3xl font-bold tracking-tight">
                  {t.home.featuredTitle}
                </h2>
                <p className="text-sm text-[var(--text-secondary)] max-w-2xl">
                  {t.home.featuredSubtitle}
                </p>
              </div>
              <Link
                href="/cars"
                className="glass-interactive crystal-sheen min-h-[44px] px-4 rounded-xl inline-flex items-center gap-2 text-xs sm:text-sm font-medium self-start sm:self-auto transition-transform hover:-translate-y-0.5 active:scale-95"
              >
                <span>{t.home.viewAllFleet}</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
            </div>
          </MotionReveal>

          {!cms.configured ? (
            <CrystalCard className="p-6 text-sm text-[var(--status-warning-text)]">
              {locale === 'bn' ? 'গাড়ির তালিকা এখন পাওয়া যাচ্ছে না। কিছুক্ষণ পরে আবার দেখুন।' : 'The fleet is temporarily unavailable. Please check back shortly.'}
            </CrystalCard>
          ) : (
            <MotionStaggerGrid className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {displayFleet.map((vehicle) => (
                <MotionStaggerItem key={vehicle.id}>
                  <VehicleCard vehicle={vehicle} />
                </MotionStaggerItem>
              ))}
            </MotionStaggerGrid>
          )}
        </div>
      </section>

      {/* SECTION 03: STEP 02 — SEAMLESS 4-STEP BOOKING JOURNEY */}
      <section className="px-3 sm:px-6">
        <div className="mx-auto max-w-7xl space-y-6">
          <MotionReveal>
            <div className="space-y-2 max-w-2xl">
              <h2 className="text-2xl sm:text-3xl font-bold tracking-tight">
                {t.home.processTitle}
              </h2>
              <p className="text-sm text-[var(--text-secondary)]">{t.home.processSubtitle}</p>
            </div>
          </MotionReveal>
          <MotionStaggerGrid className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {[
              { n: '01', title: t.home.step1Title, desc: t.home.step1Desc, icon: Sparkles },
              { n: '02', title: t.home.step2Title, desc: t.home.step2Desc, icon: CalendarCheck },
              { n: '03', title: t.home.step3Title, desc: t.home.step3Desc, icon: CheckCircle2 },
              { n: '04', title: t.home.step4Title, desc: t.home.step4Desc, icon: Lock },
            ].map((step) => {
              const Icon = step.icon;
              return (
                <MotionStaggerItem key={step.n}>
                  <CrystalCard elevated interactive className="p-5 sm:p-6 space-y-3 h-full">
                    <div className="flex items-center justify-between">
                      <span className="glass-surface px-2.5 py-1 rounded-full text-[11px] font-mono tracking-widest">
                        STEP {step.n}
                      </span>
                      <span className="skeuo-dial w-8 h-8 rounded-full flex items-center justify-center shrink-0">
                        <Icon className="w-4 h-4" />
                      </span>
                    </div>
                    <h3 className="text-base font-semibold">{step.title}</h3>
                    <p className="text-xs sm:text-sm text-[var(--text-secondary)] leading-relaxed">
                      {step.desc}
                    </p>
                  </CrystalCard>
                </MotionStaggerItem>
              );
            })}
          </MotionStaggerGrid>
        </div>
      </section>

      {/* SECTION 04: STEP 03 & 04 — CRYSTAL PILLARS & VERIFIED GUEST REVIEWS */}
      <section className="px-3 sm:px-6">
        <div className="mx-auto max-w-7xl space-y-12">
          <div className="space-y-6">
            <MotionReveal>
              <div className="space-y-2 max-w-2xl">
                <h2 className="text-2xl sm:text-3xl font-bold tracking-tight">
                  {cms.about.title}
                </h2>
                <p className="text-sm text-[var(--text-secondary)]">{cms.about.subtitle}</p>
              </div>
            </MotionReveal>
            <MotionStaggerGrid className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {cms.about.pillars.map((pillar, idx) => (
                <MotionStaggerItem key={idx}>
                  <CrystalCard interactive className="p-5 sm:p-6 flex items-start gap-4 h-full">
                    <div className="skeuo-dial w-10 h-10 rounded-xl flex items-center justify-center shrink-0">
                      <Shield className="w-4 h-4" />
                    </div>
                    <div className="space-y-1">
                      <h3 className="text-base font-semibold">{pillar.title}</h3>
                      <p className="text-xs sm:text-sm text-[var(--text-secondary)] leading-relaxed">
                        {pillar.desc}
                      </p>
                    </div>
                  </CrystalCard>
                </MotionStaggerItem>
              ))}
            </MotionStaggerGrid>
          </div>

          {cms.about.reviews.length > 0 ? (
            <div className="space-y-6">
              <MotionReveal>
                <div className="space-y-2">
                  <h2 className="text-2xl sm:text-3xl font-bold tracking-tight">
                    {t.home.reviewsTitle}
                  </h2>
                </div>
              </MotionReveal>
              <MotionStaggerGrid className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {cms.about.reviews.map((rev, idx) => (
                  <MotionStaggerItem key={idx}>
                    <CrystalCard interactive className="p-5 sm:p-6 flex flex-col justify-between gap-4 h-full">
                      <p className="text-sm leading-relaxed text-[var(--text-secondary)]">
                        &ldquo;{rev.quote}&rdquo;
                      </p>
                      <div className="pt-3 border-t border-[var(--glass-border-subtle)]">
                        <div className="text-sm font-semibold">{rev.name}</div>
                        <div className="text-xs text-[var(--text-muted)]">{rev.role}</div>
                      </div>
                    </CrystalCard>
                  </MotionStaggerItem>
                ))}
              </MotionStaggerGrid>
            </div>
          ) : null}
        </div>
      </section>

      {/* SECTION 05: FAQ & DIRECT CONCIERGE RESERVATION */}
      <section className="px-3 sm:px-6">
        <div className="mx-auto max-w-7xl space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            <MotionReveal className="lg:col-span-7 space-y-4">
              <h2 className="text-2xl sm:text-3xl font-bold tracking-tight">{t.home.faqTitle}</h2>
              <FaqAccordion items={cms.faq.items} />
            </MotionReveal>

            <MotionReveal delay={0.08} className="lg:col-span-5">
              <CrystalCard elevated className="p-6 sm:p-8 space-y-5">
                <CrystalBadge tone="info">{cms.brand.name}</CrystalBadge>
                <h3 className="text-xl sm:text-2xl font-bold tracking-tight">{t.home.ctaTitle}</h3>
                <p className="text-sm text-[var(--text-secondary)] leading-relaxed">
                  {t.home.ctaSubtitle}
                </p>
                <div className="glass-surface rounded-2xl p-4 space-y-1.5 text-xs sm:text-sm text-[var(--text-secondary)]">
                  <p><strong>Address:</strong> {cms.brand.address}</p>
                  <p><strong>Phone:</strong> {cms.brand.phone}</p>
                  <p><strong>Hours:</strong> {cms.brand.hours}</p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <BkashLogo />
                  <NagadLogo />
                  <RocketLogo />
                </div>
                <div className="flex flex-col sm:flex-row gap-2.5 pt-1">
                  <Link
                    href="/cars"
                    style={{
                      backgroundColor: 'var(--cta-primary-bg)',
                      color: 'var(--cta-primary-text)',
                    }}
                    className="crystal-sheen min-h-[46px] px-5 rounded-xl flex items-center justify-center gap-2 text-sm font-semibold flex-1 transition-transform hover:-translate-y-0.5 active:scale-95"
                  >
                    <span>{t.home.ctaButton}</span>
                    <ArrowRight className="w-4 h-4" />
                  </Link>
                  <TrackedExternalLink
                    href={whatsappHref}
                    eventName="whatsapp_click"
                    eventParams={{ location: 'home_bottom_cta' }}
                    className="glass-interactive crystal-sheen min-h-[46px] px-5 rounded-xl flex items-center justify-center gap-2 text-sm font-medium transition-transform hover:-translate-y-0.5 active:scale-95"
                  >
                    <MessageCircle className="w-4 h-4" />
                    <span>WhatsApp</span>
                  </TrackedExternalLink>
                </div>
              </CrystalCard>
            </MotionReveal>
          </div>
        </div>
      </section>
    </div>
  );
}
