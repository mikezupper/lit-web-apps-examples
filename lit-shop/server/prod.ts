// Production server: serves the vite/prerender output in dist/client
// (hashed assets, prerendered SSG pages, sitemap, robots, products index)
// and streams everything else — SSR product pages per request, CSR routes as
// minimal document shells — through the same Hono app the dev server uses.
//
// Run AFTER `npm run build`:  npm start
import { readFile } from 'node:fs/promises';
import { join, normalize } from 'node:path';
import { serve } from '@hono/node-server';
import { serveStatic } from '@hono/node-server/serve-static';
import { Hono } from 'hono';
import { createApp } from '../src/entry-server.js';
import type { Assets } from '../src/document.js';

const OUT = 'dist/client';

// Hashed entry script from the vite manifest — same lookup the prerenderer does.
const manifest = JSON.parse(await readFile(join(OUT, '.vite/manifest.json'), 'utf8'));
const entry = manifest['src/entry-client.ts'];
const assets: Assets = {
  scripts: [`/${entry.file}`],
  styles: ['/styles.css', ...(entry.css ?? []).map((f: string) => `/${f}`)],
};

const app = new Hono();

// 1. Static files (hashed assets, styles.css, products-index.json, sitemap…).
app.use('/*', serveStatic({ root: OUT }));

// 2. Prerendered SSG pages: /category/desk → dist/client/category/desk/index.html
app.use('*', async (c, next) => {
  const path = new URL(c.req.url).pathname;
  if (c.req.method === 'GET' && !path.includes('.')) {
    const file = normalize(join(OUT, path, 'index.html'));
    if (file.startsWith(normalize(OUT))) {
      try {
        return c.html(await readFile(file, 'utf8'));
      } catch {
        // Not prerendered — fall through to live rendering.
      }
    }
  }
  await next();
});

// 3. Everything else: streaming SSR (product pages), CSR shells, 404s.
app.route('/', createApp(assets));

const port = Number(process.env.PORT ?? 3000);
serve({ fetch: app.fetch, port }, () =>
  console.log(`lit-shop prod → http://localhost:${port}`),
);
