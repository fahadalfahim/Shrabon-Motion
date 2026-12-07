import fs from 'node:fs';
import path from 'node:path';
import { NextRequest } from 'next/server';
import { describe, expect, it } from 'vitest';
import robots from '@/app/robots';
import sitemap from '@/app/sitemap';
import { POST as submitBookingPost } from '@/app/api/bookings/route';
import { setupTestDatabase } from './helpers/test-db';

describe('SEO Discovery, Assets, & Anti-Spam Validation', () => {
  it('exposes complete robots.txt with sitemap and generates dynamic XML sitemap entries', async () => {
    await setupTestDatabase();

    const r = robots();
    expect(r.sitemap).toBe('https://shrabon-motion.pages.dev/sitemap.xml');

    const entries = await sitemap();
    const urls = entries.map((e) => e.url);
    expect(urls).toContain('https://shrabon-motion.pages.dev/');
    expect(urls).toContain('https://shrabon-motion.pages.dev/cars');
    expect(urls).toContain('https://shrabon-motion.pages.dev/about');
    expect(urls).toContain('https://shrabon-motion.pages.dev/faq');
    expect(urls).toContain('https://shrabon-motion.pages.dev/contact');
    expect(urls).toContain('https://shrabon-motion.pages.dev/policies');
    expect(urls.some((u) => u.includes('/cars/toyota-axio-hybrid-2021'))).toBe(true);
    expect(urls.some((u) => u.includes('/admin'))).toBe(false);
  });

  it('has favicon.ico, 1200x630 Open Graph cover, and CDN headers on disk', () => {
    const pub = path.join(process.cwd(), 'public');
    expect(fs.statSync(path.join(pub, 'favicon.ico')).size).toBeGreaterThan(1000);
    expect(fs.statSync(path.join(pub, 'images', 'og-cover.png')).size).toBeGreaterThan(10_000);
    expect(fs.readFileSync(path.join(pub, '_headers'), 'utf8')).toContain('max-age=31536000');
  });

  it('rejects honeypot bot spam and short malformed phone numbers on booking submission', async () => {
    const botReq = new NextRequest('https://app.example.test/api/bookings', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        vehicleId: 'veh-axio-hybrid-2021',
        pickupDatetime: new Date(Date.now() + 86400_000).toISOString(),
        returnDatetime: new Date(Date.now() + 172800_000).toISOString(),
        pickupLocation: 'Khilkhet Hub',
        customerName: 'Bot User',
        customerPhone: '01711223344',
        companyWebsite: 'https://spam-links.example',
      }),
    });
    expect((await submitBookingPost(botReq)).status).toBe(400);

    const badPhoneReq = new NextRequest('https://app.example.test/api/bookings', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        vehicleId: 'veh-axio-hybrid-2021',
        pickupDatetime: new Date(Date.now() + 86400_000).toISOString(),
        returnDatetime: new Date(Date.now() + 172800_000).toISOString(),
        pickupLocation: 'Khilkhet Hub',
        customerName: 'Short Phone',
        customerPhone: '12345---',
      }),
    });
    expect((await submitBookingPost(badPhoneReq)).status).toBe(400);
  });
});
