import type { MetadataRoute } from 'next';

export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: '*',
      allow: ['/', '/cars', '/about', '/faq', '/policies', '/contact'],
      disallow: ['/admin', '/admin/', '/api/', '/booking/track/'],
    },
  };
}
