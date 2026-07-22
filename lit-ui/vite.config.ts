import { defineConfig } from 'vitest/config';

export default defineConfig({
  ssr: {
    // Keep lit + ssr packages external so Node's export-condition resolution
    // picks the node builds (which install @lit-labs/ssr-dom-shim).
    external: ['lit', '@lit-labs/ssr'],
  },
  test: {
    // SSR-safety tests run in plain Node — no browser, no DOM. This is the
    // point: proving every component constructs and renders server-side.
    environment: 'node',
    include: ['src/**/*.test.ts'],
  },
});
