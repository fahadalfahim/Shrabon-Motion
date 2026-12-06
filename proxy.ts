import { NextRequest, NextResponse } from 'next/server';

export function proxy(request: NextRequest) {
  if (['GET', 'HEAD', 'OPTIONS'].includes(request.method))
    return NextResponse.next();
  const origin = request.headers.get('origin');
  const site = request.headers.get('sec-fetch-site');
  // The browser sets Origin and Fetch Metadata. Non-browser integrations can omit both.
  if (
    (origin !== null && origin !== new URL(request.url).origin) ||
    (site !== null && site !== 'same-origin' && site !== 'none')
  ) {
    return NextResponse.json(
      { error: 'Request origin is not allowed.' },
      {
        status: 403,
        headers: { 'Cache-Control': 'private, no-store' },
      },
    );
  }
  return NextResponse.next();
}

export const config = {
  matcher: [
    '/api/admin/:path*',
    '/api/cars',
    '/api/bookings/:path*',
    '/api/locale',
  ],
};
