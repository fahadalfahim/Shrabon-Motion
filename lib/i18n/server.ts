import { cookies } from 'next/headers';
import en from '@/locales/en.json';
import bn from '@/locales/bn.json';
import type { Locale } from '@/types';

export async function getRequestLocale(): Promise<Locale> {
  const cookieStore = await cookies();
  const val = cookieStore.get('shrabon_locale')?.value;
  return val === 'bn' ? 'bn' : 'en';
}

export function getMessages(locale: Locale) {
  return locale === 'bn' ? bn : en;
}
