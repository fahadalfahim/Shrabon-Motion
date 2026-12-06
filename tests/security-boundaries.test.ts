import { describe, expect, it } from 'vitest';
import { NextRequest } from 'next/server';
import fs from 'node:fs';
import path from 'node:path';
import { proxy } from '../proxy';
import robots from '../app/robots';
import { signSessionToken } from '@/lib/security/tokens';
import { readLimitedBody, RequestTooLarge } from '@/lib/http/body';
import { matchesFileType } from '@/lib/security/file-type';
import { isSupportedPushEndpoint } from '@/lib/security/push-endpoint';
import { apiError } from '@/lib/http/api';
import { postgresConnectionString } from '@/lib/db/postgres';

describe('request boundaries', () => {
  it('requires verified TLS for remote PostgreSQL hosts and preserves local configuration', () => {
    const local = 'postgres://localhost/test?sslmode=disable';
    expect(postgresConnectionString(local)).toBe(local);
    for (const remote of [
      'postgres://db.example.test/localhost?sslmode=disable',
      local + '&host=db.example.test&ssl=no-verify',
    ]) {
      expect(
        new URL(postgresConnectionString(remote)).searchParams.get('sslmode'),
      ).toBe('verify-full');
    }
  });
  const target = 'https://app.example.test/api/admin/auth/login';
  it('accepts same-origin writes and rejects other browser origins', () => {
    const request = (origin: string) =>
      new NextRequest(target, { method: 'POST', headers: { origin } });
    expect(proxy(request(new URL(target).origin)).status).toBe(200);
    expect(proxy(request('https://other.example.test')).status).toBe(403);
    expect(proxy(request('null')).status).toBe(403);
  });
  it('applies the byte limit with or without a declared length', async () => {
    const small = new Request(target, { method: 'POST', body: 'abc' });
    expect(await readLimitedBody(small, 3)).toEqual(
      new TextEncoder().encode('abc'),
    );
    await expect(
      readLimitedBody(new Request(target, { method: 'POST', body: 'abcd' }), 3),
    ).rejects.toThrow(RequestTooLarge);
  });
  it('checks the file signature and the push destination', () => {
    expect(
      matchesFileType(Buffer.from('89504e470d0a1a0a', 'hex'), 'image/png'),
    ).toBe(true);
    expect(matchesFileType(Buffer.from('test'), 'image/png')).toBe(false);
    expect(
      isSupportedPushEndpoint('https://fcm.googleapis.com/fcm/send/example'),
    ).toBe(true);
    expect(isSupportedPushEndpoint('https://example.test/notify')).toBe(false);
    expect(isSupportedPushEndpoint('http://fcm.googleapis.com/example')).toBe(
      false,
    );
  });
  it('keeps internal error details off the wire', async () => {
    expect(
      await apiError(new Error('internal-only diagnostic'), 500).text(),
    ).not.toContain('internal-only');
  });
  it('isolates /admin routes and /api/admin endpoints at the edge', () => {
    const adminRes = proxy(new NextRequest('https://app.example.test/admin'));
    expect(adminRes.status).toBe(307);
    expect(adminRes.headers.get('location')).toBe('https://app.example.test/admin/login');
    expect(adminRes.headers.get('x-robots-tag')).toContain('noindex');

    const subPageRes = proxy(new NextRequest('https://app.example.test/admin/bookings'));
    expect(subPageRes.status).toBe(307);
    expect(subPageRes.headers.get('location')).toBe('https://app.example.test/admin/login');

    const unauthApi = proxy(new NextRequest('https://app.example.test/api/admin/bookings'));
    expect(unauthApi.status).toBe(401);

    const forgedRes = proxy(
      new NextRequest('https://app.example.test/admin', {
        headers: { cookie: 'shrabon_admin_session=tampered.token' },
      }),
    );
    expect(forgedRes.status).toBe(307);

    const validCookie = signSessionToken({
      sub: 'prof-super-admin-01',
      email: 'owner@example.test',
      role: 'super_admin',
    });
    const okAdmin = proxy(
      new NextRequest('https://app.example.test/admin', {
        headers: { cookie: `shrabon_admin_session=${validCookie}` },
      }),
    );
    expect(okAdmin.status).toBe(200);
    expect(okAdmin.headers.get('x-robots-tag')).toContain('noindex');

    const okApi = proxy(
      new NextRequest('https://app.example.test/api/admin/bookings', {
        headers: { cookie: `shrabon_admin_session=${validCookie}` },
      }),
    );
    expect(okApi.status).toBe(200);
  });
  it('excludes /admin from robots.txt and keeps public footer free of admin links', () => {
    const rules = robots().rules;
    const rule = Array.isArray(rules) ? rules[0] : rules;
    expect(rule.disallow).toEqual(expect.arrayContaining(['/admin', '/admin/', '/api/']));

    const footerSource = fs.readFileSync(
      path.join(process.cwd(), 'components/navigation/SiteFooter.tsx'),
      'utf8',
    );
    expect(footerSource).not.toMatch(/\/admin|Admin Sign In|Admin Portal/i);
  });
});
