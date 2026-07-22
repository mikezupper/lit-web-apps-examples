# lit-shop

A storefront built with **pure Lit web components** — no meta-framework. One
route table drives three rendering modes: static pages prerendered at build
time, product pages streamed per request, and cart/checkout rendered entirely
in the browser. The flagship sample for the `lit-web-apps` skill.

## Commands

```sh
npm install
npm run dev        # SSR dev server with Vite asset pipeline  → http://localhost:5173
npm run build      # vite client build + SSG prerender into dist/client
npm start          # production server (statics + streaming SSR + CSR shells)
npm test           # Vitest (node): SSR smoke, cart store, __DATA__ escaping
npm run typecheck  # tsc --noEmit
```

## One route table, three modes

| Route | Mode | Rendered | Why |
|---|---|---|---|
| `/`, `/category/:slug` | `ssg` | at build → `dist/client/**/index.html` | Catalog known at build; CDN-servable, zero JS needed to read |
| `/products/:id` | `ssr` | per request (Hono + streaming) | Stock/availability vary per request; full SEO (OG + JSON-LD Product) |
| `/cart`, `/checkout` | `csr` | in the browser | Personal, uncrawlable state; server sends a minimal document shell |

## Architecture

```
                      src/routes.ts  (single source of truth: pattern + mode + load + page)
                            │
        ┌───────────────────┼─────────────────────┐
        ▼                   ▼                     ▼
 scripts/prerender.ts  src/entry-server.ts   src/entry-client.ts
 (build time: walks    (Hono app: streams    (hydrate-support FIRST →
  ssg routes, writes   RenderResultReadable   seed __DATA__ → wake islands
  HTML+DSD, sitemap,   for ssr; bare-tag      on idle/interact → import
  robots, products     shells for csr)        CSR page modules)
  index)                     │
        │              ┌─────┴──────┐
        ▼              ▼            ▼
  dist/client     server/dev.ts  server/prod.ts
  (static HTML,   (Vite middle-  (serves dist/client statics +
   hashed JS,     ware + live    prerendered pages, streams the
   index.json)    SSR per req)   rest through the same app)

  Data:      ProductApi interface ── LocalProductApi (in-process, server)
             (services boundary)  └─ HttpProductApi  (fetches /products-index.json, browser)
  App state: @lit-labs/signals cart store (localStorage-persisted)
  Services:  @lit/context (servicesContext, sessionContext) from <shop-shell> on CSR pages
  Async:     @lit/task (search island, cart suggestions)
```

## "This replaces Next.js" — claims → evidence

| Next.js feature | lit-shop equivalent | Evidence |
|---|---|---|
| Static generation (`getStaticProps`/`generateStaticParams`) | `mode: 'ssg'` + `paths()` expansion | `scripts/prerender.ts`; `dist/client/category/*/index.html` |
| Server rendering (`getServerSideProps`/RSC) | `mode: 'ssr'` + `load()` in the route handler, streamed | `src/entry-server.ts` (RenderResultReadable); stock + `fetchedAt` change per request |
| Client-only pages | `mode: 'csr'` — server streams bare tags, browser renders | `src/routes.ts` `/cart`; SSR test asserts no shadow root in the shell |
| Hydration / partial hydration (islands) | `defer-hydration` protocol: idle/interact/visible wake | `src/entry-client.ts`; cart-badge (idle), search + add-to-cart (interact) |
| `next/head` SEO, OG images, JSON-LD | server-only document template | `src/document.ts`: canonical, OG, JSON-LD Product |
| Data serialization (`__NEXT_DATA__`) | `__DATA__` script-safe JSON, seeded pre-hydration | `src/document.ts` `safeJson`; `src/document.test.ts` proves `</script>` cannot break out |
| API routes / data layer | `ProductApi` services boundary (swap in Rust/Go without touching components) | `src/services/*` — two implementations of one interface |
| App-wide state / context | TC39 signals store + `@lit/context` | `src/state/cart.ts`, `src/components/shop-shell.ts` |
| Form actions + validation | native `<form>` + form-associated custom elements (ElementInternals) | `src/components/shop-input.ts`, `:user-invalid`, `form:has(:user-invalid)` |
| Route transitions | cross-document View Transitions (`@view-transition`), product-tile morphs | `public/styles.css`; `view-transition-name: product-<id>` on figures |
| `sitemap.xml` / `robots.txt` generation | emitted from the same route table at build | `scripts/prerender.ts` |
| The runtime itself | **none** — static HTML + ~a few KB of islands; no framework server required for SSG output | `dist/client` is servable by nginx/CDN/Go/Rust |

What you give up: RSC-style server components-in-components (here, *all* data
loads in route handlers — arguably simpler), and Vercel-shaped deployment
magic. What you gain: zero lock-in, platform primitives (DSD, ElementInternals,
signals, container queries) that outlive any framework, and pages that are
readable with JavaScript disabled.

## Mismatch-proof island patterns used here

- **cart-badge** (idle wake): server renders with an empty store; the client
  reads localStorage only in `firstUpdated()` — *after* hydration — so both
  first renders are identical and the real count arrives as a signal update.
- **add-to-cart** (interact wake): template depends only on server-stamped
  attributes (`?soldout=`) and local defaults; the product payload for the
  click handler comes from `__DATA__`, seeded before the module is imported.
- **shop-search** (interact wake): `@lit/task` is INITIAL on both server and
  first client render → renders nothing but the input on both sides.

## Notes

- tsconfig: `experimentalDecorators: true` + `useDefineForClassFields: false`
  are load-bearing (Lit reactivity dies without them).
- `@lit-labs/ssr-client/lit-element-hydrate-support.js` must be the first
  import in `entry-client.ts`, before anything that imports `lit`.
- `npm ls signal-polyfill` must show exactly one copy.
- The prod server runs via `tsx` and imports `src/` directly (no separate SSR
  bundle) — one less build artifact; swap in a `vite build --ssr` step if you
  need a node_modules-free deployment unit.
