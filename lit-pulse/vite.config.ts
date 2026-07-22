import { defineConfig } from 'vitest/config';

export default defineConfig({
  build: {
    target: 'es2022',
  },
  test: {
    // Store/aggregation logic only — pure data code, no DOM. Component code
    // is exercised by the running app; no browser-mode tests in this repo.
    environment: 'node',
    include: ['src/**/*.test.ts'],
  },
});
