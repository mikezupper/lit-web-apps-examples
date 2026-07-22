// SERVER-ONLY module: uses the server-only html tag which can render full
// documents (<!doctype>, <head>, <script>). Never import from client code.
import { html } from '@lit-labs/ssr';
import { unsafeHTML } from 'lit/directives/unsafe-html.js';
import type { Page } from './routes.js';

export interface Assets {
  scripts: string[];
  styles: string[];
}

export const SITE_ORIGIN = process.env.SITE_ORIGIN ?? 'https://lit-shop.example';

// Script-safe JSON: '</script>' inside data must not break out of the data
// block, and U+2028/U+2029 are JS line terminators. NOTE the replacement
// strings use ESCAPED sequences ('\\u2028') — literal characters there would
// themselves be line terminators and break the emitted script.
const safeJson = (data: unknown) =>
  JSON.stringify(data)
    .replace(/</g, '\\u003c')
    .replace(/\u2028/g, '\\u2028')
    .replace(/\u2029/g, '\\u2029');

/**
 * Inline JSON <script> blocks (JSON-LD, __DATA__). A normal template binding
 * would HTML-escape the payload (&quot;\u2026), which browsers do NOT decode
 * inside <script> \u2014 JSON.parse and crawlers would both choke. This is the
 * ONE audited unsafeHTML call site in the app: it is injection-safe because
 * safeJson output cannot contain '<' (every one is <-escaped), so no
 * tag \u2014 including </script> \u2014 can appear in the emitted block.
 */
const jsonScript = (attrs: string, data: unknown) =>
  unsafeHTML(`<script ${attrs}>${safeJson(data)}</script>`);

const header = () => html`
  <header class="site-header">
    <a class="brand" href="/">🧡 lit-shop</a>
    <nav aria-label="Categories">
      <a href="/category/desk">Desk &amp; Studio</a>
      <a href="/category/apparel">Apparel</a>
    </nav>
    <!-- Islands live in document-level light DOM so entry-client's
         querySelectorAll finds them without shadow-root walking. -->
    <shop-search defer-hydration data-hydrate="interact"></shop-search>
    <cart-badge defer-hydration data-hydrate="idle"></cart-badge>
  </header>
`;

const footer = () => html`
  <footer class="site-footer">
    <p>
      lit-shop is a demo storefront built with pure Lit web components — SSG,
      streaming SSR, and CSR from one route table. Nothing is for sale, but
      everything is rendered honestly.
    </p>
  </footer>
`;

/**
 * The document shell around every page. `data` (SSR routes only) is embedded
 * as script-safe JSON in #__DATA__ and seeded into client state before any
 * island module is imported.
 */
export const renderDocument = (
  page: Page,
  path: string,
  assets: Assets,
  data?: unknown,
) => html`
  <!doctype html>
  <html lang="en">
    <head>
      <meta charset="utf-8">
      <meta name="viewport" content="width=device-width, initial-scale=1">
      <title>${page.meta.title}</title>
      <meta name="description" content=${page.meta.description}>
      <link rel="canonical" href="${SITE_ORIGIN}${path}">
      <meta property="og:title" content=${page.meta.title}>
      <meta property="og:description" content=${page.meta.description}>
      <meta property="og:url" content="${SITE_ORIGIN}${path}">
      ${Object.entries(page.meta.og ?? {}).map(
        ([k, v]) => html`<meta property="og:${k}" content=${v}>`,
      )}
      ${page.meta.jsonLd ? jsonScript('type="application/ld+json"', page.meta.jsonLd) : ''}
      ${assets.styles.map((href) => html`<link rel="stylesheet" href=${href}>`)}
      ${assets.scripts.map((src) => html`<script type="module" src=${src}></script>`)}
    </head>
    <body>
      ${header()}
      <main>${page.body}</main>
      ${footer()}
      ${data !== undefined
        ? jsonScript('type="application/json" id="__DATA__"', data)
        : ''}
    </body>
  </html>
`;
