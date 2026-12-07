import type { MetadataRoute } from 'next';
import { isDatabaseReady } from '@/lib/db/postgres';
import { listVehicles } from '@/modules/cars/service';
import { APP_URL } from '@/lib/seo/metadata';

export const dynamic = 'force-dynamic';

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const now = new Date();
  const staticPages: MetadataRoute.Sitemap = [
    {
      url: `${APP_URL}/`,
      lastModified: now,
      changeFrequency: 'daily',
      priority: 1.0,
    },
    {
      url: `${APP_URL}/cars`,
      lastModified: now,
      changeFrequency: 'daily',
      priority: 0.95,
    },
    {
      url: `${APP_URL}/about`,
      lastModified: now,
      changeFrequency: 'weekly',
      priority: 0.8,
    },
    {
      url: `${APP_URL}/faq`,
      lastModified: now,
      changeFrequency: 'weekly',
      priority: 0.8,
    },
    {
      url: `${APP_URL}/contact`,
      lastModified: now,
      changeFrequency: 'monthly',
      priority: 0.85,
    },
    {
      url: `${APP_URL}/policies`,
      lastModified: now,
      changeFrequency: 'monthly',
      priority: 0.6,
    },
  ];

  try {
    if (await isDatabaseReady()) {
      const vehicles = await listVehicles({ includeArchived: false });
      const vehicleUrls: MetadataRoute.Sitemap = vehicles.map((v) => ({
        url: `${APP_URL}/cars/${encodeURIComponent(v.slug)}`,
        lastModified: now,
        changeFrequency: 'weekly',
        priority: 0.9,
      }));
      return [...staticPages, ...vehicleUrls];
    }
  } catch {
    // Fallback cleanly to static routes if DB is unavailable at build time
  }

  return staticPages;
}
