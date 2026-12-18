# lit-web-apps-examples

**Five working applications proving that Lit web components replace the entire meta-framework stack — React, Next.js, form libraries, portal systems, animation libraries — with the web platform itself.**

[![Built with lit-web-apps skill](https://img.shields.io/badge/built%20with-lit--web--apps%20skill-8a2be2)](https://github.com/mikezupper/lit-web-apps-skill)
[![Lit](https://img.shields.io/npm/v/lit?label=lit&logo=lit&logoColor=white&color=324fff)](https://www.npmjs.com/package/lit)
[![@lit-labs/ssr](https://img.shields.io/npm/v/@lit-labs/ssr?label=%40lit-labs%2Fssr&color=f9a825)](https://www.npmjs.com/package/@lit-labs/ssr)
[![@lit-labs/signals](https://img.shields.io/npm/v/@lit-labs/signals?label=%40lit-labs%2Fsignals&color=f9a825)](https://www.npmjs.com/package/@lit-labs/signals)
[![TypeScript](https://img.shields.io/badge/TypeScript-strict-3178c6?logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Vite](https://img.shields.io/badge/Vite-build%20%2B%20SSR-646cff?logo=vite&logoColor=white)](https://vitejs.dev/)
[![Vitest](https://img.shields.io/badge/tests-74%20passing-6e9f18?logo=vitest&logoColor=white)](#running-the-test-suites)
[![Meta-frameworks](https://img.shields.io/badge/meta--frameworks-0-success)](https://lit.dev/)
[![Web Components](https://img.shields.io/badge/Web%20Components-standards--based-29abe2?logo=webcomponentsdotorg&logoColor=white)](https://developer.mozilla.org/docs/Web/API/Web_components)
[![License](https://img.shields.io/badge/license-CC_BY_4.0-lightgrey)](LICENSE)
[![Last commit](https://img.shields.io/github/last-commit/mikezupper/lit-web-apps-examples)](https://github.com/mikezupper/lit-web-apps-examples/commits/main)
[![Repo stars](https://img.shields.io/github/stars/mikezupper/lit-web-apps-examples?style=flat&logo=github)](https://github.com/mikezupper/lit-web-apps-examples/stargazers)

---

## Motivation

Every claim in the [lit-web-apps skill](https://github.com/mikezupper/lit-web-apps-skill) — "SSR without a meta-framework," "forms without a form library," "islands without Astro," "fine-grained reactivity without a rewrite" — is easy to write and easy to doubt. This repository is the proof. Each app was built **by an AI agent following the skill**, then verified end-to-end: type-checked, tested, built, and (where servers exist) smoke-tested over HTTP.

The exercise runs both directions. The apps validate the skill, and building them **hardened** it: road-testing surfaced ~15 real corrections — including a genuine security/correctness bug (template bindings HTML-escape JSON inside `<script>`, silently breaking `__DATA__` payloads and JSON-LD for crawlers) — that were fed back into the skill as fixes. If you want the methodology, start with the skill repo; if you want running code, you're in the right place.

## Goals

1. **Prove each claim with a dedicated app.** Every example exists to demonstrate specific capabilities — its README states exactly which claims it proves.
2. **Be honest reference implementations.** No demo shortcuts that wouldn't survive production: strict TypeScript, immutable state, real form participation, accessibility affordances, escaped serialization, tests.
3. **Show the size story.** A full kanban app with animation and drag-and-drop is **21 KB gzipped**. A real-time dashboard with a 50k-row virtualized log is **~28 KB**. Content pages ship **zero** component JavaScript.
4. **Stay platform-first.** Custom elements, Declarative Shadow DOM, ElementInternals, Popover API, `<dialog>`, View Transitions, container queries, oklch + `light-dark()` — dependencies only where the platform genuinely has no answer yet (signals polyfill, SSR renderer, virtualizer).

## The apps

| App | Type | Renders | Client JS (gzip) | Tests | Proves |
|---|---|---|---|---|---|
| [`lit-launch`](lit-launch/) | Landing + docs site | **SSG** | ~6 KB entry + lazy islands | 4 | Zero-JS-by-default static sites with lazy-hydrating islands |
| [`lit-tasks`](lit-tasks/) | Kanban board | **CSR** | 21 KB total | 17 | Rich interactivity with no React, framer-motion, form, or portal library |
| [`lit-pulse`](lit-pulse/) | Real-time ops dashboard | **CSR** | ~28 KB total | 25 | Scale: 50k-row virtualized log, per-binding signal updates, canvas charts |
| [`lit-shop`](lit-shop/) | Storefront | **SSG + SSR + CSR** | ~71 KB raw, route-split | 21 | The full Next.js replacement: three render modes from one route table |
| [`lit-ui`](lit-ui/) | Design system | Library (SSR-safe) | n/a | 7 | Components that outlive framework choices: FACE controls, tokens, CEM |

### lit-launch — the static-site story

Marketing pages and docs prerendered to plain HTML with Declarative Shadow DOM. Disable JavaScript: everything still renders, styled, navigable. Two islands hydrate via the `defer-hydration` protocol — a theme toggle (wakes on idle; its template is deliberately static, with **global CSS** selecting the visible icon through `::part()` so hydration can never mismatch) and a docs search (wakes on focus; recovers keystrokes typed before hydration). SEO — canonical, Open Graph, JSON-LD, sitemap, robots — is generated from the same route table that renders the pages.

### lit-tasks — the interactivity story

Three-column kanban. Cards FLIP-animate between columns using `@lit-labs/motion`'s `animate()` with `id`/`inId` "magic move." Drag-and-drop is a reusable pointer-capture reactive controller (5px threshold, Esc cancel, keyboard alternatives, `aria-live` announcements). The card editor is a native `<dialog>` containing **form-associated custom elements** (ElementInternals: `setFormValue`, `setValidity`, reset/restore callbacks) with native constraint validation. Context menus use the Popover API with anchor positioning — there is no portal code because the top layer makes portals obsolete.

### lit-pulse — the performance story

A mock telemetry feed pushes ~20 events/sec into a signals store seeded with 10,000 events (bounded immutable append, 50k cap). KPI tiles render **once**; hot values update through the `watch()` directive and canvas sparklines through a `Signal.subtle.Watcher` bridge — zero component re-renders on the hot path, all repaints rAF-coalesced. The event log runs `@lit-labs/virtualizer` over the full list with `:has()`-styled filter chips. Chart colors are validated for contrast and color-vision deficiency in both themes.

### lit-shop — the flagship

One route table, three modes: `/` and `/category/:slug` prerender at build (SSG); `/products/:id` streams per request from a Hono server with per-request stock, OG tags, and JSON-LD `Product` schema (SSR); `/cart` and `/checkout` are client-rendered (CSR). A signals cart persists to localStorage and surfaces through a lazily-hydrating `cart-badge` island; checkout is a form-associated custom-element form with a `<dialog>` confirmation. All data access flows through a typed `ProductApi` interface — swapping the in-process implementation for a Go or Rust HTTP backend touches nothing else. Page data crosses the server/client boundary via a script-safe, **raw-emitted** `__DATA__` block, with a test proving a product named `</script>` cannot break out of it.

### lit-ui — the ecosystem story

`@lit-ui/core`: button, input, select, dialog, card. The input and select are complete form-associated controls; the select's listbox is a top-layer `popover` pinned with CSS anchor positioning and full keyboard navigation. The button's loading state is an ElementInternals custom state styled via `:state(loading)`. Theming is a contract: an oklch color ramp + `light-dark()` tokens in `tokens.css`, consumed exclusively through `var(--ui-*)`, with `::part()` hooks documented per component. A generated `custom-elements.json` manifest feeds editors and doc tooling. Seven SSR-safety tests prove every component (including FACE ones, via the shimmed `attachInternals`) renders in plain Node.

## Getting started

**Prerequisites:** Node.js ≥ 22.12 (required by Hono 5 and Vitest 5; last verified on Node 26) and npm. No global tools needed.

Each app is **standalone** — its own `package.json`, lockfile, and `node_modules`. There are no workspaces and no root install; this keeps every example copy-pasteable as a project seed.

```bash
git clone https://github.com/mikezupper/lit-web-apps-examples.git
cd lit-web-apps-examples/<app>   # e.g. lit-shop
npm install
```

### Commands per app

| Command | lit-launch | lit-tasks | lit-pulse | lit-shop | lit-ui |
|---|---|---|---|---|---|
| `npm run dev` | SSR dev server :5173 | Vite :5173 | Vite :5173 | SSR dev server :5173 | Vite demo page |
| `npm run build` | client build + prerender → `dist/client/` | `dist/` | `dist/` | client build + prerender → `dist/client/` | `tsc` → `dist/` |
| `npm test` | SSR smoke tests | store tests | store/aggregation tests | SSR + cart + escape tests | SSR-safety tests |
| `npm run preview` | serve static build | serve build | serve build | — | — |
| `npm start` | — | — | — | **prod server** (statics + live SSR + CSR) :3000 | — |
| extras | — | `typecheck` | `check` | `typecheck` | `typecheck`, `manifest` |

### Configuration

Both server-rendered apps read environment variables (all optional):

| Variable | Apps | Default | Purpose |
|---|---|---|---|
| `SITE_ORIGIN` | lit-launch, lit-shop | `https://lit-launch.example` / `https://lit-shop.example` | Absolute origin for canonical URLs, Open Graph, and `sitemap.xml` — set to your real domain before a production build |
| `PORT` | lit-launch, lit-shop dev servers | `5173` | Dev server port |

Example production flows:

```bash
# lit-launch: fully static — no server needed in production
cd lit-launch
SITE_ORIGIN=https://yourdomain.com npm run build
# deploy dist/client/ to any static host, CDN, nginx, or a Go/Rust file server

# lit-shop: static + streaming SSR
cd lit-shop
SITE_ORIGIN=https://shop.yourdomain.com npm run build
npm start        # serves prerendered SSG pages, streams SSR product pages, CSR shell
```

### Running the test suites

Every suite runs in plain Node (no browser download) in well under a second each:

```bash
for app in lit-launch lit-tasks lit-pulse lit-shop lit-ui; do (cd $app && npm test); done
```

74 tests across the five apps: SSR rendering (Declarative Shadow DOM emission, SEO metadata, JSON round-trips), state stores (immutability, persistence, corrupt-payload rejection), aggregation math, and serialization escaping.

## Techniques catalog

Where to look for a working implementation of each pattern:

| Technique | App(s) | Where |
|---|---|---|
| One route table → SSG/SSR/CSR | lit-shop, lit-launch | `src/routes.ts` |
| Server-only document shell (SEO, full `<html>`) | lit-launch, lit-shop | `src/document.ts` |
| Script-safe JSON emission (`jsonScript` + `unsafeHTML`) | lit-shop, lit-launch | `src/document.ts` + escape test |
| Streaming SSR (Hono + `RenderResultReadable`) | lit-shop, lit-launch | `src/entry-server.ts` |
| Vite middleware-mode SSR dev server | lit-shop, lit-launch | `server/dev.ts` |
| `defer-hydration` islands (idle / interact / visible wake) | lit-launch, lit-shop | `src/entry-client.ts` |
| Mismatch-proof island templates (`::part()` + global CSS) | lit-launch | `theme-toggle.ts` + `styles.css` |
| Pre-hydration keystroke recovery | lit-launch | `docs-search.ts` (`firstUpdated`) |
| Signals store modules (immutable, persisted, testable) | lit-tasks, lit-pulse, lit-shop | `src/state/` |
| `watch()` per-binding hot-path updates | lit-pulse | `kpi-tile.ts` |
| `Signal.subtle.Watcher` → imperative (canvas) bridge | lit-pulse | `src/state/subscribe.ts` |
| Bounded immutable append for high-churn lists | lit-pulse | `src/state/telemetry.ts` |
| `@lit-labs/virtualizer` big lists | lit-pulse | `event-log.ts` |
| FLIP magic-move animation (`animate()` `id`/`inId`) | lit-tasks | `task-board.ts` |
| Reusable pointer-capture drag controller | lit-tasks | `src/controllers/drag-controller.ts` |
| Form-associated custom elements (full ElementInternals) | lit-ui, lit-tasks, lit-shop | `ui-input.ts`, `src/components/fields/` |
| Popover API menus/listboxes + CSS anchor positioning | lit-ui, lit-tasks | `ui-select.ts`, `task-card.ts` |
| Native `<dialog>` modals (no portal) | all interactive apps | dialog components |
| ElementInternals custom `:state()` | lit-ui | `ui-button.ts` (loading) |
| Typed services layer (Rust/Go-swappable backends) | lit-shop | `src/services/` |
| @lit/context DI for CSR shells | lit-shop | `shop-shell.ts`, `src/state/context.ts` |
| @lit/task async data with race safety | lit-launch, lit-shop | search islands, cart suggestions |
| oklch + `light-dark()` design tokens, cascade layers | all | `styles.css` / `tokens.css` |
| Container queries, `:has()`, `@starting-style` | all | component styles |
| Cross-page View Transitions (MPA) | lit-launch, lit-shop | `@view-transition` in `styles.css` |
| Custom Elements Manifest generation | lit-ui | `npm run manifest` |
| SSR-safety tests in plain Node | all SSR-capable | `src/ssr.test.ts` |

## Repository layout

```
lit-web-apps-examples/
├── lit-launch/   # SSG landing + docs (islands showcase)
├── lit-tasks/    # CSR kanban (interactivity showcase)
├── lit-pulse/    # CSR dashboard (performance showcase)
├── lit-shop/     # SSG+SSR+CSR storefront (flagship)
├── lit-ui/       # design-system package (architecture showcase)
├── LICENSE       # MIT
└── README.md
```

Each app's own README goes deeper: the exact claims it proves, architecture notes, and patterns worth stealing.

## Relationship to the skill

These examples are the companion to [**lit-web-apps-skill**](https://github.com/mikezupper/lit-web-apps-skill) — an agent skill (for Claude Code and compatible tools) encoding the full methodology: pinned stack decisions, golden rules, and thirteen reference guides. Install the skill and an AI agent can build apps like these; findings from building *these* apps flowed back into the skill as fixes. Keep both repos in sync: when the skill's quarterly audit lands breaking updates (labs graduations, API changes), rebuild the affected examples against it. Each rebuild is recorded in [CHANGELOG.md](CHANGELOG.md).

## License

Text, markup, and code licensed under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) © 2026 Mike Zupper.
