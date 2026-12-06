import { isDatabaseReady } from '@/lib/db/postgres';
import { getAllWebsiteContent } from '@/modules/cms/service';
import type { Locale } from '@/types';

export interface PublicCmsBundle {
  configured: boolean;
  brand: {
    name: string;
    shortName: string;
    tagline: string;
    phone: string;
    whatsapp: string;
    email: string;
    address: string;
    hours: string;
    founderName?: string;
    founderTitle?: string;
    socialHandle?: string;
  };
  hero: {
    eyebrow: string;
    title: string;
    subtitle: string;
    primaryCta: string;
    secondaryCta: string;
    heroImage: string;
    stats: Array<{ label: string; value: string }>;
  };
  about: {
    title: string;
    subtitle: string;
    story: string;
    pillars: Array<{ title: string; desc: string }>;
    reviews: Array<{ name: string; role: string; quote: string }>;
  };
  faq: {
    items: Array<{ q: string; a: string }>;
  };
  policies: {
    termsTitle: string;
    termsBody: string;
    privacyTitle: string;
    privacyBody: string;
  };
  bookingSettings: {
    requireEmail: boolean;
    requireDrivingLicense: boolean;
    enableCouponField: boolean;
    enableDeliveryChoice: boolean;
    enableSelfDriveOption: boolean;
    defaultPickupLocations: string[];
  };
}

export async function loadPublicCms(locale: Locale): Promise<PublicCmsBundle> {
  if (!(await isDatabaseReady())) {
    return {
      configured: false,
      brand: {
        name: 'Ventures Travel',
        shortName: 'Ventures',
        tagline: 'Your Journey. Your Freedom. Car Rental & Travel Services Across Bangladesh',
        phone: '+880 1760-366666',
        whatsapp: '+8801760366666',
        email: 'info@venturestravel.com',
        address: 'Lake City Concord Shopping Complex, Khilkhet, Dhaka 1229',
        hours: 'Daily 07:00 AM – 11:30 PM',
        founderName: 'Syed Rasekul Islam',
        founderTitle: 'Founder & CEO',
        socialHandle: 'VENTURES TRAVEL',
      },
      hero: {
        eyebrow: locale === 'bn' ? 'ঢাকা, বাংলাদেশ' : 'Dhaka, Bangladesh',
        title: locale === 'bn' ? 'আপনার যাত্রা শুরু হোক এখানেই।' : 'Your journey starts here.',
        subtitle: locale === 'bn' ? 'সেডান, এসইউভি বা এমপিভি দিয়ে আপনার পরবর্তী ভ্রমণ পরিকল্পনা করুন।' : 'Plan your next trip across Bangladesh by sedan, SUV or MPV.',
        primaryCta: locale === 'bn' ? 'গাড়ি দেখুন' : 'Explore Fleet',
        secondaryCta: 'Contact',
        heroImage: '/images/hero-car.webp',
        stats: [],
      },
      about: { title: 'Ventures Travel', subtitle: '', story: '', pillars: [], reviews: [] },
      faq: { items: [] },
      policies: { termsTitle: 'Rental Terms', termsBody: '', privacyTitle: 'Privacy Policy', privacyBody: '' },
      bookingSettings: {
        requireEmail: false,
        requireDrivingLicense: false,
        enableCouponField: true,
        enableDeliveryChoice: true,
        enableSelfDriveOption: true,
        defaultPickupLocations: ['Khilkhet Hub — Lake City Concord, Dhaka 1229'],
      },
    };
  }

  const all = await getAllWebsiteContent();
  const pick = <T,>(key: string, fallback: T): T => {
    const sec = all[key];
    if (!sec) return fallback;
    const raw = locale === 'bn' ? sec.content_bn : sec.content_en;
    return (raw && Object.keys(raw).length > 0 ? raw : sec.content_en) as T;
  };

  return {
    configured: true,
    brand: pick('brand', {
      name: 'Ventures Travel',
      shortName: 'Ventures',
      tagline: 'Your Journey. Your Freedom. Car Rental & Travel Services Across Bangladesh',
      phone: '+880 1760-366666',
      whatsapp: '+8801760366666',
      email: 'info@venturestravel.com',
      address: 'Lake City Concord Shopping Complex, Khilkhet, Dhaka 1229',
      hours: 'Daily 07:00 AM – 11:30 PM',
      founderName: 'Syed Rasekul Islam',
      founderTitle: 'Founder & CEO',
      socialHandle: 'VENTURES TRAVEL',
    }),
    hero: pick('hero', {
      eyebrow: 'DHAKA EXECUTIVE FLEET',
      title: 'Precision Mobility, Curated for Bangladesh.',
      subtitle: 'Reserve verified vehicles without creating an account.',
      primaryCta: 'Explore Fleet',
      secondaryCta: 'Check Availability',
      heroImage: '/images/hero-car.webp',
      stats: [],
    }),
    about: pick('about', {
      title: 'Why Choose Ventures Travel',
      subtitle: '',
      story: '',
      pillars: [],
      reviews: [],
    }),
    faq: pick('faq', { items: [] }),
    policies: pick('policies', {
      termsTitle: 'Rental Terms & Conditions',
      termsBody: '',
      privacyTitle: 'Privacy Policy',
      privacyBody: '',
    }),
    bookingSettings: pick('booking_settings', {
      requireEmail: false,
      requireDrivingLicense: false,
      enableCouponField: true,
      enableDeliveryChoice: true,
      enableSelfDriveOption: true,
      defaultPickupLocations: ['Khilkhet Hub — Lake City Concord, Dhaka 1229'],
    }),
  };
}
