import { Hono } from 'hono';
import { Readable } from 'node:stream';
import { render } from '@lit-labs/ssr';
import { RenderResultReadable } from '@lit-labs/ssr/lib/render-result-readable.js';
import { matchRoute, notFound } from './routes.js';
import { searchIndex } from './content/docs.js';
import { renderDocument, type Assets } from './document.js';

/** Streaming SSR app — used by the dev server (and usable as an SSR prod server). */
export function createApp(assets: Assets) {
  const app = new Hono();

  // In production this file is written statically by the prerenderer;
  // this route keeps the search island working in dev.
  app.get('/search-index.json', (c) => c.json(searchIndex()));

  app.get('*', (c) => {
    const url = new URL(c.req.url);
    const page = matchRoute(url);
    const result = render(renderDocument(page ?? notFound(), url.pathname, assets));
    return c.body(
      Readable.toWeb(new RenderResultReadable(result)) as unknown as ReadableStream,
      page ? 200 : 404,
      { 'content-type': 'text/html; charset=utf-8' },
    );
  });

  return app;
}
