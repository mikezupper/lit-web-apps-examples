// SSR smoke tests — run in plain Node: prove every route renders on the
// server (no DOM access in constructor/willUpdate/render) and emits
// Declarative Shadow DOM + SEO metadata.
import { describe, it, expect } from 'vitest';
import { render } from '@lit-labs/ssr';
import { collectResult } from '@lit-labs/ssr/lib/render-result.js';
import { routes, matchRoute, notFound } from './routes.js';
import { renderDocument } from './document.js';

const assets = { scripts: ['/entry-client.js'], styles: ['/styles.css'] };

const renderPath = async (path: string) => {
  const page = matchRoute(new URL(`http://test${path}`)) ?? notFound();
  return collectResult(render(renderDocument(page, path, assets)));
};

describe('SSR', () => {
  it('renders every prerenderable route with Declarative Shadow DOM', async () => {
    for (const route of routes) {
      for (const path of route.paths()) {
        const html = await renderPath(path);
        expect(html, path).toContain('shadowrootmode="open"');
        expect(html, path).toContain('<!doctype html>');
      }
    }
  });

  it('emits SEO metadata on the home page', async () => {
    const html = await renderPath('/');
    expect(html).toContain('<title>Lit Launch — framework-free web apps</title>');
    expect(html).toContain('property="og:title"');
    expect(html).toContain('application/ld+json');
    // JSON-LD must be REAL JSON — template bindings entity-escape, which
    // browsers/crawlers do not decode inside <script>. Guard against it.
    const ld = html.match(/application\/ld\+json"[^>]*>([^<]*)<\/script>/)![1];
    expect(ld).not.toContain('&quot;');
    expect(JSON.parse(ld)['@type']).toBe('SoftwareApplication');
    expect(html).toContain('rel="canonical"');
  });

  it('renders docs content into shadow roots', async () => {
    const html = await renderPath('/docs/islands');
    expect(html).toContain('defer-hydration');
    expect(html).toContain('The defer-hydration protocol');
  });

  it('falls back to the 404 page', async () => {
    const html = await renderPath('/nope');
    expect(html).toContain('404');
  });
});
