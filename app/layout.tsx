import type { Metadata, Viewport } from 'next';
import { Inter, Noto_Sans_Bengali } from 'next/font/google';
import './globals.css';
import { AppProvider } from '@/components/providers/AppProvider';
import { InstallPromptSheet } from '@/components/pwa/InstallPromptSheet';
import { GoogleAnalyticsAndConsent } from '@/components/analytics/GoogleAnalyticsAndConsent';
import { getRequestLocale } from '@/lib/i18n/server';
import {
  APP_URL,
  BRAND_DESCRIPTION,
  BRAND_KEYWORDS,
  BRAND_NAME,
  DEFAULT_OG_IMAGE,
} from '@/lib/seo/metadata';
import { GA_MEASUREMENT_ID } from '@/lib/analytics/gtag';

const inter = Inter({
  subsets: ['latin'],
  variable: '--font-inter',
  display: 'swap',
});

const notoBengali = Noto_Sans_Bengali({
  subsets: ['bengali', 'latin'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-bn',
  display: 'swap',
});

export const metadata: Metadata = {
  metadataBase: new URL(APP_URL),
  title: {
    default: 'Ventures Travel — Car Rental & Travel Services Across Bangladesh',
    template: '%s | Ventures Travel',
  },
  description: BRAND_DESCRIPTION,
  keywords: BRAND_KEYWORDS,
  authors: [{ name: 'Syed Rasekul Islam', url: `${APP_URL}/contact` }],
  creator: BRAND_NAME,
  publisher: BRAND_NAME,
  category: 'Car Rental & Travel Services',
  applicationName: BRAND_NAME,
  manifest: '/manifest.webmanifest',
  alternates: {
    canonical: '/',
  },
  openGraph: {
    type: 'website',
    locale: 'en_US',
    alternateLocale: ['bn_BD'],
    url: APP_URL,
    siteName: BRAND_NAME,
    title: 'Ventures Travel — Car Rental & Travel Services Across Bangladesh',
    description: BRAND_DESCRIPTION,
    images: [DEFAULT_OG_IMAGE],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Ventures Travel — Car Rental & Travel Services Across Bangladesh',
    description: BRAND_DESCRIPTION,
    images: [DEFAULT_OG_IMAGE.url],
  },
  verification: {
    ...(process.env.NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION
      ? { google: process.env.NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION }
      : {}),
    ...(process.env.NEXT_PUBLIC_BING_SITE_VERIFICATION
      ? { other: { 'msvalidate.01': process.env.NEXT_PUBLIC_BING_SITE_VERIFICATION } }
      : {}),
  },
  appleWebApp: {
    capable: true,
    title: 'Ventures',
    statusBarStyle: 'black-translucent',
  },
  icons: {
    icon: [
      { url: '/favicon.ico', sizes: 'any' },
      { url: '/icons/favicon-32.png', sizes: '32x32', type: 'image/png' },
      { url: '/icons/icon-192.png', sizes: '192x192', type: 'image/png' },
    ],
    shortcut: ['/favicon.ico'],
    apple: [{ url: '/icons/apple-touch-icon.png', sizes: '180x180', type: 'image/png' }],
  },
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
  viewportFit: 'cover',
  themeColor: '#0b101b',
};

const THEME_INIT_SCRIPT = `
(function(){
  try {
    var t = localStorage.getItem('shrabon-theme') || 'dark';
    var d = t === 'system' ? (window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light') : t;
    document.documentElement.setAttribute('data-theme', d);
  } catch (e) {
    document.documentElement.setAttribute('data-theme', 'dark');
  }
})();
`;

const GA_INIT_SCRIPT = `
window.dataLayer = window.dataLayer || [];
function gtag(){window.dataLayer.push(arguments);}
window.gtag = gtag;
(function(){
  var granted = false;
  try { granted = localStorage.getItem('ventures-cookie-consent') === 'accepted'; } catch (e) {}
  gtag('consent', 'default', {
    analytics_storage: granted ? 'granted' : 'denied',
    ad_storage: 'denied',
    ad_user_data: 'denied',
    ad_personalization: 'denied',
    wait_for_update: 500
  });
  gtag('js', new Date());
  gtag('config', ${JSON.stringify(GA_MEASUREMENT_ID)}, { anonymize_ip: true, send_page_view: granted });
})();
`;

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const locale = await getRequestLocale();

  return (
    <html
      lang={locale}
      data-theme="dark"
      data-scroll-behavior="smooth"
      suppressHydrationWarning
      className={`${inter.variable} ${notoBengali.variable}`}
    >
      <head>
        <link rel="preconnect" href="https://www.googletagmanager.com" />
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
        <script dangerouslySetInnerHTML={{ __html: GA_INIT_SCRIPT }} />
      </head>
      <body className="crystal-canvas min-h-dvh antialiased selection:bg-white/25 relative">
        <AppProvider initialLocale={locale}>
          <div className="relative z-10 min-h-dvh">
            {children}
          </div>
          <InstallPromptSheet />
          <GoogleAnalyticsAndConsent />
        </AppProvider>
      </body>
    </html>
  );
}
