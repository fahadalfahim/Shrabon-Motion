export const GA_MEASUREMENT_ID =
  process.env.NEXT_PUBLIC_GA_MEASUREMENT_ID?.trim() || 'G-PTWH5SSHS5';

export const COOKIE_CONSENT_STORAGE_KEY = 'ventures-cookie-consent';

export type CookieConsentStatus = 'accepted' | 'essential' | null;

declare global {
  interface Window {
    dataLayer?: unknown[];
    gtag?: (...args: unknown[]) => void;
  }
}

export function getSavedCookieConsent(): CookieConsentStatus {
  if (typeof window === 'undefined') return null;
  try {
    const val = window.localStorage.getItem(COOKIE_CONSENT_STORAGE_KEY);
    return val === 'accepted' || val === 'essential' ? val : null;
  } catch {
    return null;
  }
}

export function applyAnalyticsConsent(granted: boolean): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(
      COOKIE_CONSENT_STORAGE_KEY,
      granted ? 'accepted' : 'essential'
    );
  } catch {
    // Ignore storage quota errors
  }

  if (typeof window.gtag === 'function') {
    window.gtag('consent', 'update', {
      analytics_storage: granted ? 'granted' : 'denied',
      ad_storage: 'denied',
      ad_user_data: 'denied',
      ad_personalization: 'denied',
    });
    if (granted) {
      window.gtag('event', 'page_view', {
        page_path: window.location.pathname,
        page_title: document.title,
      });
    }
  }
}

export function trackPageView(path: string): void {
  if (typeof window === 'undefined') return;
  if (getSavedCookieConsent() !== 'accepted') return;
  if (typeof window.gtag !== 'function') return;
  window.gtag('config', GA_MEASUREMENT_ID, {
    page_path: path,
  });
}

export function trackEvent(
  eventName: string,
  params?: Record<string, string | number | boolean | undefined>
): void {
  if (typeof window === 'undefined') return;
  if (getSavedCookieConsent() !== 'accepted') return;
  if (typeof window.gtag !== 'function') return;
  window.gtag('event', eventName, params || {});
}
