import type { MetadataRoute } from 'next';
import { APP_URL } from '@/lib/seo/metadata';

export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: '*',
      allow: ['/', '/cars', '/cars/', '/about', '/faq', '/policies', '/contact'],
      disallow: ['/admin', '/admin/', '/api/', '/booking/track/'],
    },
    sitemap: `${APP_URL}/sitemap.xml`,
    host: APP_URL,
  };
}
