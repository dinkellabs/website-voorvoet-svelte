import { PUBLIC_UMAMI_SCRIPT_URL, PUBLIC_UMAMI_WEBSITE_ID } from '$app/env/public';
import { LINK_PLAN_PORTAL } from '$app/env/private';
import type { PageKey, Lang } from '#lib/i18n/route-map.js';
import { pageKeyForPath } from '#lib/i18n/route-map.js';
import { organizationLD } from '#lib/seo/structured-data.js';
import type { LayoutServerLoad } from './$types.js';

export const load: LayoutServerLoad = ({ url, params }) => {
  // Root layout runs for paths without a [lang=lang] match (e.g. /sitemap.xml,
  // /health). Fall back to 'nl' rather than throw via langFromParams.
  const langParam = params.lang;
  const lang: Lang =
    langParam === 'nl' || langParam === 'de' || langParam === 'en' ? langParam : 'nl';
  const currentPath = url.pathname;

  const resolved = pageKeyForPath(currentPath);
  const pageKey: PageKey | null = resolved?.page ?? null;

  const result: {
    lang: Lang;
    pageKey: PageKey | null;
    currentPath: string;
    siteStructuredData: Array<Record<string, unknown>>;
    umamiScriptUrl?: string;
    umamiWebsiteId?: string;
    planPortalUrl?: string;
  } = {
    lang,
    pageKey,
    currentPath,
    siteStructuredData: [organizationLD()],
  };

  if (PUBLIC_UMAMI_SCRIPT_URL) {
    result.umamiScriptUrl = PUBLIC_UMAMI_SCRIPT_URL;
    if (PUBLIC_UMAMI_WEBSITE_ID) {
      result.umamiWebsiteId = PUBLIC_UMAMI_WEBSITE_ID;
    }
  }

  if (LINK_PLAN_PORTAL) {
    result.planPortalUrl = LINK_PLAN_PORTAL;
  }

  return result;
};
