import { PUBLIC_DISALLOW_INDEXING } from '$app/env/public';
import { SITE_URL } from '$app/env/private';
import type { RequestHandler } from '@sveltejs/kit';

export const GET: RequestHandler = () => {
  const disallow = PUBLIC_DISALLOW_INDEXING === 'true';
  const siteUrl = SITE_URL ?? 'https://voorvoet.nl';

  const body = disallow
    ? `User-agent: *\nDisallow: /\n`
    : `User-agent: *\nDisallow: /dev/\nDisallow: /go/\nAllow: /\n\nSitemap: ${siteUrl}/sitemap.xml\n`;

  return new Response(body, {
    headers: {
      'Content-Type': 'text/plain',
      'Cache-Control': 'public, max-age=3600',
    },
  });
};
