# lit-launch

Product landing + docs site built with the [lit-web-apps skill](https://github.com/mikezupper/lit-web-apps-skill) — the **SSG showcase** of the sample-app series.

## The claims this app proves

- **Zero JavaScript by default.** Every page is prerendered to static HTML with Declarative Shadow DOM. Disable JavaScript: the whole site — content, styles, navigation — still works.
- **Islands, not apps.** Exactly two things hydrate: the theme toggle (wakes on idle) and the docs search (wakes when you focus it), via the `defer-hydration` community protocol. Total client JS: ~6 KB gzipped entry + lazily-loaded island chunks.
- **SEO from the server shell.** Title, description, canonical, Open Graph, and JSON-LD are emitted by a server-only document template; `sitemap.xml` and `robots.txt` generate from the same route table that renders the pages.
- **No JS runtime in production.** `dist/client/` is plain files — serve it from a CDN, nginx, or a Go/Rust file server.

## Commands

```bash
npm run dev       # SSR dev server (Vite middleware mode) → http://localhost:5173
npm run build     # vite build + prerender → dist/client/
npm run preview   # serve the static build locally
npm test          # SSR smoke tests (every route renders on the server, in Node)
```

## How it works

```
src/routes.ts        one route table: patterns, prerender paths, page templates, meta
src/document.ts      server-only <html> shell — SEO, theme init, islands in light DOM
src/pages/*          content pages (custom elements; rendered at build time, never hydrated)
src/components/*     islands (theme-toggle, docs-search) — hydrate lazily
src/entry-client.ts  hydrate-support + island wake logic (idle | interact | visible)
scripts/prerender.ts walks the route table → static HTML + sitemap + search index
server/dev.ts        same renderer per-request in dev, with Vite HMR for assets
```

Patterns worth stealing:

- **Mismatch-proof islands.** `theme-toggle`'s template is static — both icons always render, and *global* CSS picks the visible one via `html[data-theme] theme-toggle::part(...)`. Server DOM always equals the client's first render, so hydration can't mismatch regardless of the stored theme.
- **Pre-hydration keystroke recovery.** `docs-search` is a real server-rendered `<input>` before hydration; on wake, `firstUpdated()` reads `input.value` into reactive state so nothing typed early is lost.
- **Wake strategies as data.** Islands declare `data-hydrate="idle|interact|visible"`; a ~40-line loop in `entry-client.ts` is the entire islands runtime.
