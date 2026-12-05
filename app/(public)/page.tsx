import React from 'react';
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

export const dynamic = 'force-dynamic';

export default async function HomePage() {
  const locale = await getRequestLocale();
  const t = getMessages(locale);
  const cms = await loadPublicCms(locale);
  const vehicles = (await isDatabaseReady()) ? await listVehicles({ includeArchived: false }) : [];
  const featured = vehicles.filter((v) => v.is_featured).slice(0, 4);
  const displayFleet = featured.length > 0 ? featured : vehicles.slice(0, 4);
  const whatsappHref = `https://wa.me/${cms.brand.whatsapp.replace(/[^\d]/g, '')}`;

  return (
    <div className="space-y-16 sm:space-y-24 pb-16">
      {/* SECTION 01: FLAGSHIP HERO SHOWCASE + SEPARATE QUICK SEARCH COMMAND BAR */}
      <section className="px-3 sm:px-6 pt-5 sm:pt-8">
        <div className="mx-auto max-w-7xl space-y-4">
          <div className="glass-surface-elevated rounded-[30px] overflow-hidden relative">
            <div className="glass-highlight-overlay" />

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-4 items-center p-5 sm:p-8 lg:p-10">
              {/* Editorial Value Proposition & Unified Stat Capsule */}
              <div className="lg:col-span-6 space-y-5 relative z-10">
                <CrystalBadge tone="info">
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>{cms.hero.eyebrow}</span>
                </CrystalBadge>

                <h1 className="text-3xl sm:text-4xl lg:text-5xl font-bold tracking-tight leading-[1.12]">
                  {cms.hero.title}
                </h1>

                <p className="text-sm sm:text-base text-[var(--text-secondary)] leading-relaxed max-w-xl">
                  {cms.hero.subtitle}
                </p>

                <div className="flex flex-wrap items-center gap-3 pt-1">
                  <Link
                    href="/cars"
                    style={{
                      backgroundColor: 'var(--cta-primary-bg)',
                      color: 'var(--cta-primary-text)',
                      borderColor: 'var(--cta-primary-border)',
                    }}
                    className="crystal-sheen min-h-[48px] px-6 rounded-2xl border inline-flex items-center justify-center gap-2 text-sm font-semibold transition-transform hover:-translate-y-0.5 active:scale-95"
                  >
                    <span>{cms.hero.primaryCta}</span>
                    <ArrowRight className="w-4 h-4" />
                  </Link>
                  <a
                    href={whatsappHref}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="glass-interactive crystal-sheen min-h-[48px] px-5 rounded-2xl inline-flex items-center justify-center gap-2 text-sm font-medium transition-transform hover:-translate-y-0.5 active:scale-95"
                  >
                    <MessageCircle className="w-4 h-4" />
                    <span>{t.nav.whatsapp}</span>
                  </a>
                </div>

                {/* Single Clean Unified Liquid Glass Stat Bar */}
                {cms.hero.stats.length > 0 ? (
                  <div className="glass-surface rounded-2xl p-3 sm:p-4 grid grid-cols-3 divide-x divide-[var(--glass-border-subtle)] text-center sm:text-left">
                    {cms.hero.stats.map((st, idx) => (
                      <div key={idx} className="px-2 sm:px-3 first:pl-0 last:pr-0">
                        <div className="text-lg sm:text-2xl font-bold tracking-tight">
                          {st.value}
                        </div>
                        <div className="text-[10px] sm:text-xs text-[var(--text-muted)] mt-0.5 truncate">
                          {st.label}
                        </div>
                      </div>
                    ))}
                  </div>
                ) : null}
              </div>

              {/* Clean Studio Visual Window + Integrated MFS Ready Capsule */}
              <div className="lg:col-span-6 relative z-10 space-y-3">
                <div className="glass-surface rounded-[24px] overflow-hidden aspect-video relative">
                  <img
                    src={cms.hero.heroImage || '/images/hero-car.webp'}
                    alt="Shrabon Motion Flagship Vehicle"
                    className="w-full h-full object-cover"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/55 via-transparent to-transparent pointer-events-none" />
                  <div
                    style={{
                      backgroundColor: 'rgba(10, 11, 15, 0.72)',
                      borderColor: 'rgba(255, 255, 255, 0.28)',
                      backdropFilter: 'none',
                      WebkitBackdropFilter: 'none',
                    }}
                    className="absolute bottom-3 left-3 right-3 rounded-2xl border px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs text-white"
                  >
                    <span className="font-medium">
                      {locale === 'bn'
                        ? 'গেস্ট বুকিং • লগইন প্রয়োজন নেই'
                        : 'Guest Booking • Zero Registration'}
                    </span>
                    <div className="flex items-center gap-1.5">
                      <BkashLogo className="h-6 scale-90" />
                      <NagadLogo className="h-6 scale-90" />
                      <RocketLogo className="h-6 scale-90" />
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Standalone Floating Liquid Quick Availability Bar */}
          <MotionReveal delay={0.05}>
            <AvailabilitySearchBar />
          </MotionReveal>
        </div>
      </section>

      {/* SECTION 02: STEP 01 — CURATED EXECUTIVE FLEET */}
      <section className="px-3 sm:px-6">
        <div className="mx-auto max-w-7xl space-y-6">
          <MotionReveal>
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
              <div className="space-y-2">
                <CrystalBadge tone="neutral">
                  <span>01 · {locale === 'bn' ? 'প্রিমিয়াম ফ্লিট' : 'CURATED FLEET'}</span>
                </CrystalBadge>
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
              Database is not yet configured. Connect PostgreSQL/Supabase in `.env.local` and run
              `npm run db:migrate && npm run db:seed`.
            </CrystalCard>
          ) : (
            <MotionStaggerGrid className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-5">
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
              <CrystalBadge tone="neutral">
                <span>02 · {locale === 'bn' ? 'সহজ বুকিং ধাপ' : 'HOW IT WORKS'}</span>
              </CrystalBadge>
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
                <CrystalBadge tone="neutral">
                  <span>03 · {locale === 'bn' ? 'আমাদের মানদণ্ড' : 'THE CRYSTAL STANDARD'}</span>
                </CrystalBadge>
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
                  <CrystalBadge tone="neutral">
                    <span>04 · {locale === 'bn' ? 'অতিথিদের অভিজ্ঞতা' : 'GUEST VOICES'}</span>
                  </CrystalBadge>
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
          <MotionReveal>
            <CrystalBadge tone="neutral">
              <span>05 · {locale === 'bn' ? 'প্রশ্ন ও যোগাযোগ' : 'ANSWERS & CONCIERGE'}</span>
            </CrystalBadge>
          </MotionReveal>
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
                  <a
                    href={whatsappHref}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="glass-interactive crystal-sheen min-h-[46px] px-5 rounded-xl flex items-center justify-center gap-2 text-sm font-medium transition-transform hover:-translate-y-0.5 active:scale-95"
                  >
                    <MessageCircle className="w-4 h-4" />
                    <span>WhatsApp</span>
                  </a>
                </div>
              </CrystalCard>
            </MotionReveal>
          </div>
        </div>
      </section>
    </div>
  );
}
