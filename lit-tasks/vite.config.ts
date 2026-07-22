import { defineConfig } from 'vitest/config';

export default defineConfig({
  build: {
    target: 'es2022',
  },
  test: {
    // Store-logic tests only — pure signal/serialization code, no DOM.
    // Component tests would use Vitest browser mode (see the lit-web-apps
    // skill's testing reference); intentionally not set up here.
    environment: 'node',
    include: ['src/**/*.test.ts'],
  },
});
