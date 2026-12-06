import { NextRequest, NextResponse } from 'next/server';
import { verifySessionToken } from '@/lib/security/tokens';

const ADMIN_SESSION_COOKIE = 'shrabon_admin_session';

const PUBLIC_ADMIN_AUTH_API_PATHS = new Set([
  '/api/admin/auth/login',
  '/api/admin/auth/google',
  '/api/admin/auth/logout',
  '/api/admin/auth/me',
]);

function hasValidAdminCookie(request: NextRequest): boolean {
  const raw = request.cookies.get(ADMIN_SESSION_COOKIE)?.value;
  if (!raw) return false;
  try {
    return verifySessionToken(raw) !== null;
  } catch {
    return false;
  }
}

function applyAdminSecurityHeaders(res: NextResponse): NextResponse {
  res.headers.set('X-Robots-Tag', 'noindex, nofollow, noarchive');
  res.headers.set('Cache-Control', 'private, no-store, no-cache, must-revalidate');
  res.headers.set('X-Frame-Options', 'DENY');
  res.headers.set('X-Content-Type-Options', 'nosniff');
  return res;
}

export function proxy(request: NextRequest) {
  const pathname = request.nextUrl.pathname;
  const isAdminPage = pathname === '/admin' || pathname.startsWith('/admin/');
  const isAdminApi = pathname.startsWith('/api/admin/');

  // 1. CSRF / Cross-Origin protection on all state-changing requests
  if (!['GET', 'HEAD', 'OPTIONS'].includes(request.method)) {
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
  }

  // 2. Isolate & guard Admin Pages before protected layouts/components render
  if (isAdminPage) {
    if (pathname !== '/admin/login' && !hasValidAdminCookie(request)) {
      return applyAdminSecurityHeaders(
        NextResponse.redirect(new URL('/admin/login', request.url)),
      );
    }
    return applyAdminSecurityHeaders(NextResponse.next());
  }

  // 3. Enforce verified admin session at edge for protected Admin APIs
  if (isAdminApi) {
    if (!PUBLIC_ADMIN_AUTH_API_PATHS.has(pathname) && !hasValidAdminCookie(request)) {
      return applyAdminSecurityHeaders(
        NextResponse.json({ error: 'Authentication required.' }, { status: 401 }),
      );
    }
    return applyAdminSecurityHeaders(NextResponse.next());
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    '/admin',
    '/admin/:path*',
    '/api/admin/:path*',
    '/api/cars',
    '/api/bookings/:path*',
    '/api/locale',
  ],
};
