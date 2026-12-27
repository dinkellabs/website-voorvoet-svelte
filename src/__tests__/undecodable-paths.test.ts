import { describe, it, expect, vi, beforeEach } from 'vitest';

vi.mock('$app/env/private', async () =>
  (await import('../test-utils/mock-env.js')).mockEnv({
    ALIAS_HOSTNAMES: 'voorvoeten.nl',
    UMAMI_API_URL: 'https://umami.example.com/api/send',
  }),
);

vi.mock('$app/env/public', async () =>
  (await import('../test-utils/mock-env.js')).mockEnv({ PUBLIC_SITE_URL: 'https://voorvoet.nl' }),
);

vi.mock('$app/env', () => ({
  dev: false,
  building: false,
}));

vi.mock('pino', () => {
  const child = vi.fn(() => ({ info: vi.fn(), debug: vi.fn(), warn: vi.fn(), error: vi.fn() }));
  const logger = { info: vi.fn(), debug: vi.fn(), warn: vi.fn(), error: vi.fn(), child };
  return { default: vi.fn(() => logger) };
});

const { mockTrackEvent } = vi.hoisted(() => ({
  mockTrackEvent: vi.fn().mockResolvedValue(undefined),
}));
vi.mock('#lib/server/umami.js', () => ({
  trackEvent: mockTrackEvent,
}));

vi.mock('#lib/server/logger.js', () => ({
  withRequestId: vi.fn(() => ({
    info: vi.fn(),
    debug: vi.fn(),
    warn: vi.fn(),
    error: vi.fn(),
  })),
  default: { info: vi.fn(), debug: vi.fn(), warn: vi.fn(), error: vi.fn() },
}));

import { handle } from '../hooks.server.js';

function makeEvent(host: string, path: string) {
  const url = new URL(`https://${host}${path}`);
  return {
    url,
    request: new Request(url, { method: 'GET' }),
    params: {},
    locals: {} as Record<string, unknown>,
    getClientAddress: () => '203.0.113.9',
  } as unknown as Parameters<typeof handle>[0]['event'];
}

function htmlResolve() {
  return vi
    .fn()
    .mockResolvedValue(
      new Response('OK', { status: 200, headers: { 'content-type': 'text/html' } }),
    );
}

beforeEach(() => {
  mockTrackEvent.mockClear();
});

// SvelteKit runs the handle hook outside its redirect try/catch when it can't
// decode the path, so a thrown redirect() here crashed the prod container.
describe('Undecodable paths', () => {
  it.each(['/%c0', '/%c0/', '/%E0%A4%A', '/nl/blog/%ff/'])(
    'answers %s with a 400 instead of throwing a redirect, on every host',
    async (path) => {
      for (const host of ['voorvoet.nl', 'voorvoeten.nl']) {
        const resolve = htmlResolve();

        const response = await handle({ event: makeEvent(host, path), resolve });

        expect(response.status).toBe(400);
        expect(resolve).not.toHaveBeenCalled();
        expect(mockTrackEvent).not.toHaveBeenCalled();
      }
    },
  );

  it('still serves paths with valid escapes', async () => {
    const resolve = htmlResolve();

    const response = await handle({
      event: makeEvent('voorvoet.nl', '/nl/blog/caf%C3%A9'),
      resolve,
    });

    expect(response.status).toBe(200);
    expect(resolve).toHaveBeenCalledOnce();
  });
});
