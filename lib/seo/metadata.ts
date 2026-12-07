import type { Metadata } from 'next';

export const APP_URL =
  process.env.NEXT_PUBLIC_APP_URL?.trim().replace(/\/+$/, '') ||
  'https://shrabon-motion.pages.dev';

export const BRAND_NAME = 'Ventures Travel';
export const BRAND_TAGLINE = 'Your Journey. Your Freedom.';
export const BRAND_DESCRIPTION =
  'Ventures Travel — Car Rental & Travel Services Across Bangladesh. Book verified executive sedans, 7-seater MPVs, and SUVs in Dhaka & nationwide without creating an account. Call or WhatsApp +880 1760-366666.';

export const DEFAULT_OG_IMAGE = {
  url: '/images/og-cover.png',
  width: 1200,
  height: 630,
  alt: 'Ventures Travel — Car Rental & Travel Services Across Bangladesh',
};

export const BRAND_KEYWORDS = [
  'Ventures Travel',
  'Ventures Travel Bangladesh',
  'Ventures Travel Dhaka',
  'Ventures Travel Khilkhet',
  'Ventures Travel car rental',
  'car rental Bangladesh',
  'rent a car Dhaka',
  'executive car rental Dhaka',
  'airport car rental Dhaka',
  'chauffeur car rental Bangladesh',
  'Toyota Noah rental Dhaka',
  'Toyota Premio rental Dhaka',
  'SUV rental Bangladesh',
  'Syed Rasekul Islam Ventures Travel',
];

export function buildCanonicalMetadata({
  title,
  description,
  path,
  image,
  noIndex = false,
  absoluteTitle = false,
}: {
  title: string;
  description: string;
  path: string;
  image?: string;
  noIndex?: boolean;
  absoluteTitle?: boolean;
}): Metadata {
  const cleanPath = path.startsWith('/') ? path : `/${path}`;
  const ogImages = image
    ? [{ url: image, width: 1200, height: 630, alt: title }]
    : [DEFAULT_OG_IMAGE];

  return {
    title: absoluteTitle ? { absolute: title } : title,
    description,
    keywords: BRAND_KEYWORDS,
    alternates: {
      canonical: cleanPath,
    },
    ...(noIndex
      ? {
          robots: {
            index: false,
            follow: false,
            nocache: true,
          },
        }
      : {
          robots: {
            index: true,
            follow: true,
            googleBot: {
              index: true,
              follow: true,
              'max-image-preview': 'large',
              'max-snippet': -1,
              'max-video-preview': -1,
            },
          },
        }),
    openGraph: {
      type: 'website',
      locale: 'en_US',
      alternateLocale: ['bn_BD'],
      url: cleanPath,
      siteName: BRAND_NAME,
      title,
      description,
      images: ogImages,
    },
    twitter: {
      card: 'summary_large_image',
      title,
      description,
      images: ogImages.map((img) => img.url),
    },
  };
}
