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
    // Keep lit + ssr packages external so Node's export-condition resolution
    // picks the node builds (which install the DOM shim).
    external: ['lit', '@lit-labs/ssr', '@lit-labs/ssr-client', '@lit/task'],
  },
  test: {
    environment: 'node',
    include: ['src/**/*.test.ts'],
  },
});
