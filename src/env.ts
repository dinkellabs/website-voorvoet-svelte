import { defineEnvVars } from '@sveltejs/kit/env';

// Every variable may be unset: features switch themselves off without their
// settings, and the production-only requirements are enforced in
// `lib/server/cap.ts`, which knows whether this is the real production host.
const optional = { schema: (value: string | undefined) => value };
const optionalPublic = { ...optional, public: true } as const;

export const variables = defineEnvVars({
  ALIAS_HOSTNAMES: optional,
  CAP_DUMMY_MODE: optional,
  CAP_ENABLED: optional,
  CAP_SECRET: optional,
  E2E_DISABLE_RATE_LIMITER: optional,
  LINK_PLAN_PORTAL: optional,
  PRICING_DATA_FILE: optional,
  REIMBURSEMENTS_DATA_FILE: optional,
  SITE_URL: optional,
  SMTP_FROM_EMAIL: optional,
  SMTP_HOST: optional,
  SMTP_PASSWORD: optional,
  SMTP_PORT: optional,
  SMTP_TO_EMAIL: optional,
  SMTP_USERNAME: optional,
  UMAMI_API_URL: optional,
  UMAMI_DEBUG: optional,
  UMAMI_TIMEOUT_MS: optional,
  UMAMI_WEBSITE_ID: optional,

  PUBLIC_BLOG_SHOW_AUTHOR: optionalPublic,
  PUBLIC_BLOG_SHOW_PUBLICATION_DATE: optionalPublic,
  PUBLIC_CAP_API_ENDPOINT: optionalPublic,
  PUBLIC_CAP_ENABLED: optionalPublic,
  PUBLIC_DISALLOW_INDEXING: optionalPublic,
  PUBLIC_SITE_URL: optionalPublic,
  PUBLIC_UMAMI_SCRIPT_URL: optionalPublic,
  PUBLIC_UMAMI_WEBSITE_ID: optionalPublic,
});
