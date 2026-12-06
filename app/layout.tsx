import type { Metadata, Viewport } from 'next';
import { Inter, Noto_Sans_Bengali } from 'next/font/google';
import './globals.css';
import { AppProvider } from '@/components/providers/AppProvider';
import { InstallPromptSheet } from '@/components/pwa/InstallPromptSheet';
import { getRequestLocale } from '@/lib/i18n/server';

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
  title: {
    default: 'Ventures Travel — Car Rental & Travel Services Across Bangladesh',
    template: '%s | Ventures Travel',
  },
  description:
    'Your Journey. Your Freedom. Plan car rental and travel across Bangladesh with Ventures Travel. Reserve verified sedans, MPVs, and SUVs in BDT without registration.',
  applicationName: 'Ventures Travel',
  manifest: '/manifest.webmanifest',
  appleWebApp: {
    capable: true,
    title: 'Ventures',
    statusBarStyle: 'black-translucent',
  },
  icons: {
    icon: [
      { url: '/icons/favicon-32.png', sizes: '32x32', type: 'image/png' },
      { url: '/icons/icon-192.png', sizes: '192x192', type: 'image/png' },
    ],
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
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
      </head>
      <body className="crystal-canvas min-h-dvh antialiased selection:bg-white/25 relative">
        <AppProvider initialLocale={locale}>
          <div className="relative z-10 min-h-dvh">
            {children}
          </div>
          <InstallPromptSheet />
        </AppProvider>
      </body>
    </html>
  );
}
