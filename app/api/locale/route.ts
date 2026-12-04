import { NextRequest, NextResponse } from 'next/server';

export async function POST(req: NextRequest) {
  const body = (await req.json()) as { locale?: string };
  const locale = body.locale === 'bn' ? 'bn' : 'en';
  const res = NextResponse.json({ locale });
  res.cookies.set('shrabon_locale', locale, {
    path: '/',
    maxAge: 60 * 60 * 24 * 365,
    sameSite: 'lax',
  });
  return res;
}
