import type { MetadataRoute } from 'next';

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL ?? process.env.WEB_URL ?? 'http://localhost:3000';

/** Public crawler directives allowing landing, marketplace, builder, and legal pages. */
export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: '*',
        allow: ['/', '/templates', '/builder', '/privacy', '/terms'],
        disallow: ['/dashboard', '/billing', '/verify-email', '/reset-password'],
      },
    ],
    sitemap: `${SITE_URL}/sitemap.xml`,
  };
}
