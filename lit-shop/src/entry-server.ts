import { Hono } from 'hono';
import { Readable } from 'node:stream';
import { render } from '@lit-labs/ssr';
import { RenderResultReadable } from '@lit-labs/ssr/lib/render-result-readable.js';
import { resolve } from './routes.js';
import { productApi } from './services/local-product-api.js';
import { renderDocument, type Assets } from './document.js';

/**
 * Streaming SSR app: one handler renders every mode.
 *  - ssr routes: data loaded per request (through the services layer), page
 *    streamed with __DATA__ embedded.
 *  - ssg routes: identical live render (prod serves the prerendered file
 *    before this handler is ever reached; in dev this IS the renderer).
 *  - csr routes: minimal document shell — the page elements are not
 *    registered on the server, so they stream as bare tags for the client.
 */
export function createApp(assets: Assets) {
  const app = new Hono();

  // In production this file is written statically by the prerenderer; this
  // route keeps the search island and HttpProductApi working in dev.
  app.get('/products-index.json', async (c) =>
    c.json({
      categories: await productApi.listCategories(),
      products: await productApi.listProducts(),
    }),
  );

  app.get('*', async (c) => {
    const url = new URL(c.req.url);
    const { page, data, status } = await resolve(url);
    const result = render(renderDocument(page, url.pathname, assets, data));
    return c.body(
      Readable.toWeb(new RenderResultReadable(result)) as unknown as ReadableStream,
      status as 200,
      { 'content-type': 'text/html; charset=utf-8' },
    );
  });

  return app;
}
