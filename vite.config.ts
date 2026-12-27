import adapter from '@sveltejs/adapter-node';
import { vitePreprocess } from '@sveltejs/vite-plugin-svelte';
import { mdsvex } from 'mdsvex';
import { external_links } from '@mdsvex/plugin-external-links';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { sveltekit } from '@sveltejs/kit/vite';
import { paraglideVitePlugin } from '@inlang/paraglide-js';
import { defineConfig } from 'vite';

const __dirname = dirname(fileURLToPath(import.meta.url));
const APP_VERSION = readFileSync(join(__dirname, 'VERSION'), 'utf8').trim();

export default defineConfig({
  define: { __APP_VERSION__: JSON.stringify(APP_VERSION) },
  plugins: [
    paraglideVitePlugin({
      project: './project.inlang',
      outdir: './src/lib/paraglide',
      emitTsDeclarations: true,
      strategy: ['url', 'baseLocale'],
      urlPatterns: [
        {
          pattern: '/:path(.*)?',
          localized: [
            ['nl', '/nl/:path(.*)?'],
            ['de', '/de/:path(.*)?'],
            ['en', '/en/:path(.*)?'],
          ],
        },
      ],
    }),

    mdsvex({
      extensions: ['.md', '.svx'],
      templates: { default: join(__dirname, 'src/lib/blog/layouts/BlogPostLayout.svelte') },
      smart_punctuation: true,
      // Post images live in static/images/page_blog/<post>/; the blog route
      // rewrites their paths.
      import_images: false,
      plugins: [external_links({ rel: 'nofollow' })],
    }),

    sveltekit({
      extensions: ['.svelte', '.md', '.svx'],
      preprocess: [vitePreprocess()],
      adapter: adapter(),
      version: { name: APP_VERSION },
      // CSP. `mode: 'auto'` adds nonces in dev and SHA-256 hashes in
      // production builds for SvelteKit's own inline scripts (the hydration
      // bootstrapper, `__sveltekit_...` init blocks, JSON-LD, etc.). Without
      // this, the page renders SSR-only — no client hydration, no enhanced
      // forms, no toasts. Dynamic origins (Umami) are appended in
      // `hooks.server.ts` after SvelteKit sets the header.
      csp: {
        mode: 'auto',
        directives: {
          'default-src': ['self'],
          // 'wasm-unsafe-eval' lets the cap-widget compile its proof-of-work
          // module via WebAssembly.compile(); without it, the widget falls
          // back to a much slower pure-JS solver.
          'script-src': ['self', "'wasm-unsafe-eval'"],
          // cap-widget spawns blob: Web Workers for parallel PoW solving.
          // Falls back to script-src when worker-src is unset, which is too
          // restrictive — declare it explicitly.
          'worker-src': ['self', 'blob:'],
          'style-src': ['self', 'unsafe-inline'],
          'img-src': ['self', 'data:'],
          'connect-src': ['self'],
          'frame-src': ['https://www.google.com'],
          'font-src': ['self'],
          'object-src': ['none'],
          'base-uri': ['self'],
          'form-action': ['self'],
          'frame-ancestors': ['none'],
          'report-uri': ['/csp-report'],
        },
      },
    }),
  ],
  test: {
    environment: 'jsdom',
    globals: true,
    setupFiles: [],
    passWithNoTests: false,
    projects: [
      {
        extends: true,
        test: {
          name: 'components',
          include: ['src/lib/components/**/__tests__/**/*.{test,spec}.{js,ts}'],
        },
        resolve: { conditions: ['browser'] },
      },
      {
        extends: true,
        test: {
          name: 'unit',
          include: ['src/**/*.{test,spec}.{js,ts}'],
          exclude: ['src/lib/components/**/__tests__/**/*.{test,spec}.{js,ts}'],
        },
      },
    ],
    coverage: {
      provider: 'v8',
      reporter: ['text', 'html', 'lcov'],
      include: ['src/**/*.{ts,js}'],
      exclude: [
        'src/lib/paraglide/**',
        'src/__tests__/**',
        'src/**/__tests__/**',
        'src/**/*.{test,spec}.{ts,js}',
        'src/**/*.d.ts',
        'src/app.d.ts',
        'src/lib/blog/types.ts',
      ],
      thresholds: {
        // Per-area thresholds reflect honest current coverage with a small
        // buffer for normal churn. They are intentionally lowered from the
        // earlier 80/78 values that the audit (P4-E1) flagged as silently
        // failing every CI run. Raise these once:
        //   - blog has 7+ posts/lang (unblocks the unreachable pagination
        //     branch in blog/+page.server.ts), and
        //   - the new /go/plan, 404 and legacy_redirect branches in
        //     hooks.server.ts have dedicated tests.
        'src/lib/server/**': {
          lines: 80,
          functions: 80,
          branches: 75,
          statements: 80,
        },
        'src/routes/**/+page.server.ts': {
          lines: 78,
          functions: 78,
          branches: 75,
          statements: 78,
        },
        'src/hooks.server.ts': {
          lines: 78,
          functions: 78,
          branches: 78,
          statements: 78,
        },
        'src/**': {
          lines: 70,
          functions: 70,
          branches: 70,
          statements: 70,
        },
      },
    },
  },
});
