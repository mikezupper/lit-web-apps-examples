// SSR smoke tests — run in plain Node: prove every server-rendered route
// works without DOM access (constructor/willUpdate/render only) and emits
// Declarative Shadow DOM + SEO metadata. NOTE: the renderer emits BOTH
// legacy `shadowroot` and standard `shadowrootmode` attributes, so we assert
// on the attribute value, never on a full '<template shadowrootmode' string.
import { describe, it, expect } from 'vitest';
import { render } from '@lit-labs/ssr';
import { collectResult } from '@lit-labs/ssr/lib/render-result.js';
import { resolve, routes } from './routes.js';
import { renderDocument, type Assets } from './document.js';
import { catalog } from './data/catalog.js';

const assets: Assets = { scripts: ['/entry-client.js'], styles: ['/styles.css'] };

const renderPath = async (path: string) => {
  const { page, data, status } = await resolve(new URL(`http://test${path}`));
  const html = await collectResult(render(renderDocument(page, path, assets, data)));
  return { html, status };
};

describe('SSG routes', () => {
  it('renders every prerenderable path with Declarative Shadow DOM', async () => {
    for (const route of routes.filter((r) => r.mode === 'ssg')) {
      for (const path of route.paths?.() ?? []) {
        const { html, status } = await renderPath(path);
        expect(status, path).toBe(200);
        expect(html, path).toContain('shadowrootmode="open"');
        expect(html, path).toContain('<!doctype html>');
        // Static pages must NOT carry per-request __DATA__.
        expect(html, path).not.toContain('id="__DATA__"');
      }
    }
  });

  it('emits SEO metadata and the product grid on the home page', async () => {
    const { html } = await renderPath('/');
    expect(html).toContain('<title>lit-shop — goods for people who ship</title>');
    expect(html).toContain('property="og:title"');
    expect(html).toContain('application/ld+json');
    expect(html).toContain('rel="canonical"');
    expect(html).toContain('Quiet Clack Keyboard');
  });

  it('renders category pages from the same route table', async () => {
    const { html } = await renderPath('/category/apparel');
    expect(html).toContain('Apparel');
    expect(html).toContain('Signals Tee');
    expect(html).toContain('shadowrootmode="open"');
  });
});

describe('SSR product route', () => {
  const id = catalog[0].id;

  it('renders per-request with OG, JSON-LD Product schema, and __DATA__', async () => {
    const { html, status } = await renderPath(`/products/${id}`);
    expect(status).toBe(200);
    expect(html).toContain('shadowrootmode="open"');
    expect(html).toContain('"@type":"Product"');
    expect(html).toContain('property="og:type" content="product"');
    expect(html).toContain('id="__DATA__"');
    expect(html).toContain(catalog[0].name);
    // The slotted island is in light DOM with its wake attributes.
    expect(html).toContain('<add-to-cart');
    expect(html).toContain('defer-hydration');
    expect(html).toContain('data-hydrate="interact"');
  });

  it('seeds __DATA__ with the same product the page rendered', async () => {
    const { html } = await renderPath(`/products/${id}`);
    const m = html.match(/<script type="application\/json" id="__DATA__">([\s\S]*?)<\/script>/);
    expect(m).toBeTruthy();
    const seeded = JSON.parse(m![1]);
    expect(seeded.product.id).toBe(id);
    expect(seeded.product.stock).toBeTypeOf('number');
  });

  it('404s for unknown products', async () => {
    const { html, status } = await renderPath('/products/does-not-exist');
    expect(status).toBe(404);
    expect(html).toContain('404');
  });
});

describe('CSR routes', () => {
  it('streams a minimal shell with bare, un-upgraded page tags', async () => {
    const { html, status } = await renderPath('/cart');
    expect(status).toBe(200);
    // The shell/page elements are NOT registered on the server → no shadow
    // root inside them; the client renders the page from scratch.
    expect(html).toContain('<shop-shell><cart-page></cart-page></shop-shell>');
    expect(html).toContain('<title>Your cart — lit-shop</title>');
    // Header islands still arrive server-rendered even on CSR pages.
    expect(html).toContain('<cart-badge');
    expect(html).toContain('shadowrootmode="open"');
  });

  it('serves the checkout shell', async () => {
    const { html } = await renderPath('/checkout');
    expect(html).toContain('<shop-shell><checkout-page></checkout-page></shop-shell>');
  });
});

describe('404', () => {
  it('falls back to the not-found page with status 404', async () => {
    const { html, status } = await renderPath('/nope');
    expect(status).toBe(404);
    expect(html).toContain('404');
    expect(html).toContain('shadowrootmode="open"');
  });
});
