// SERVER-ONLY module: uses the server-only html tag which can render full
// documents. Never import from client code.
import { html } from '@lit-labs/ssr';
import { unsafeHTML } from 'lit/directives/unsafe-html.js';
import type { Page } from './routes.js';

export interface Assets {
  scripts: string[];
  styles: string[];
}

export const SITE_ORIGIN = process.env.SITE_ORIGIN ?? 'https://lit-launch.example';

// Script-safe JSON: '</script>' inside data must not break out of the block.
const safeJson = (data: unknown) =>
  JSON.stringify(data).replace(/</g, '\\u003c').replace(/\u2028/g, '\\u2028').replace(/\u2029/g, '\\u2029');

// Template bindings are HTML-escaped even in <script> context (and browsers
// do NOT entity-decode script content), so JSON must be emitted as raw HTML.
// This is the ONE audited unsafeHTML call site: injection-safe because
// safeJson output contains no '<' at all.
const jsonScript = (attrs: string, data: unknown) =>
  unsafeHTML(`<script ${attrs}>${safeJson(data)}</script>`);

const header = () => html`
  <header class="site-header">
    <a class="brand" href="/">⚡ Lit Launch</a>
    <nav>
      <a href="/docs">Docs</a>
      <a href="https://github.com/mikezupper/lit-web-apps-skill">GitHub</a>
    </nav>
    <!-- Islands live in document-level light DOM so the wake-up logic can
         find them with querySelectorAll — no shadow-root walking needed. -->
    <docs-search defer-hydration data-hydrate="interact"></docs-search>
    <theme-toggle defer-hydration data-hydrate="idle"></theme-toggle>
  </header>
`;

const footer = () => html`
  <footer class="site-footer">
    <p>
      Built with pure Lit web components — no meta-framework.
      Rendered to static HTML at build time; this page works with JavaScript disabled.
    </p>
  </footer>
`;

export const renderDocument = (page: Page, path: string, assets: Assets) => html`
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
      <script>document.documentElement.dataset.theme = localStorage.getItem('theme') || 'light';</script>
      ${assets.styles.map((href) => html`<link rel="stylesheet" href=${href}>`)}
      ${assets.scripts.map((src) => html`<script type="module" src=${src}></script>`)}
    </head>
    <body>
      ${header()}
      <main>${page.body}</main>
      ${footer()}
    </body>
  </html>
`;
