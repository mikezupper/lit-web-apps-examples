// Dev server: Vite middleware mode serves/transforms assets; everything else
// is streamed through the SSR pipeline (same renderer the prerenderer uses).
import http from 'node:http';
import { createServer as createViteServer } from 'vite';
import { getRequestListener } from '@hono/node-server';

const vite = await createViteServer({
  server: { middlewareMode: true },
  appType: 'custom',
});

const ssrHandler = getRequestListener(async (req) => {
  // Re-loaded per request → edits to components/routes reflect on refresh.
  const { createApp } = (await vite.ssrLoadModule('/src/entry-server.ts')) as
    typeof import('../src/entry-server.js');
  return createApp({
    scripts: ['/@vite/client', '/src/entry-client.ts'],
    styles: ['/styles.css'],
  }).fetch(req);
});

const port = Number(process.env.PORT ?? 5173);
http
  .createServer((req, res) => {
    vite.middlewares(req, res, () => void ssrHandler(req, res));
  })
  .listen(port, () => console.log(`lit-launch dev → http://localhost:${port}`));
