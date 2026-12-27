// Self-host the cap-widget WASM bundles from static/ rather than letting
// cap-widget fetch them from cdn.jsdelivr.net at runtime. Keeps the CSP
// `connect-src 'self'` and avoids a third-party dependency. Both files are
// copies from `@cap.js/wasm/browser/` and must match the installed version
// (checked by cap-wasm-files.test.ts).
//
// Call `loadCapWidget()` from a client-only context (e.g. onMount) before
// rendering <cap-widget>. The import is dynamic so this module is safe to
// import from SSR'd Svelte components.

export async function loadCapWidget(): Promise<void> {
  window.CAP_CUSTOM_WASM_URL = '/cap_wasm_bg.wasm';
  window.CAP_CUSTOM_HASHWX_URL = '/cap_hashwx.wasm';
  await import('cap-widget');
}
