import { defineConfig } from 'vitest/config';

export default defineConfig({
  build: {
    target: 'es2022',
    outDir: 'dist/client',
    manifest: true,
    rollupOptions: {
      input: 'src/entry-client.ts',
    },
  },
  ssr: {
    // Keep lit + ssr + labs packages external so Node's export-condition
    // resolution picks the node builds (which install the DOM shim) and so
    // exactly one signal-polyfill instance exists on the server.
    external: [
      'lit',
      '@lit-labs/ssr',
      '@lit-labs/ssr-client',
      '@lit-labs/signals',
      '@lit/task',
      '@lit/context',
      'signal-polyfill',
    ],
  },
  test: {
    environment: 'node',
    include: ['src/**/*.test.ts'],
  },
});
