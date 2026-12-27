import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, it, expect } from 'vitest';

const wasmDir = join(process.cwd(), 'node_modules/@cap.js/wasm/browser');
const widget = readFileSync(join(process.cwd(), 'node_modules/cap-widget/src/cap.js'), 'utf8');

// The browser tests run with bot protection bypassed, so a package update that
// needs newer WASM files would otherwise only show up as broken forms in production.
describe('self-hosted Cap WASM files', () => {
  it.each([
    ['cap_wasm_bg.wasm', 'cap_wasm_bg.wasm'],
    ['cap_hashwx.wasm', 'hashwx.wasm'],
  ])('static/%s matches the installed @cap.js/wasm', (served, packaged) => {
    const actual = readFileSync(join(process.cwd(), 'static', served));
    expect(actual.equals(readFileSync(join(wasmDir, packaged)))).toBe(true);
  });

  it('covers every WASM file the widget can download', () => {
    const files = [...widget.matchAll(/\/browser\/([\w.]+\.wasm)/g)].map((match) => match[1]);
    expect([...new Set(files)].sort()).toEqual(['cap_wasm_bg.wasm', 'hashwx.wasm']);
  });
});
