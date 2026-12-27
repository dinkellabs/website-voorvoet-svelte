import { variables } from '../env.js';

/**
 * Module contents for mocking `$app/env/private` or `$app/env/public`.
 *
 * Every variable declared in `src/env.ts` is exported, `undefined` unless
 * given, because Vitest throws when a mocked module lacks a requested export.
 */
export function mockEnv(values: Partial<Record<keyof typeof variables, string>> = {}) {
  const unset = Object.fromEntries(Object.keys(variables).map((name) => [name, undefined]));
  return { ...unset, ...values };
}
