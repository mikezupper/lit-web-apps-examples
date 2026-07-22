# lit-pulse

Real-time ops dashboard built with the [lit-web-apps skill](https://github.com/mikezupper/lit-web-apps-skill) — the **CSR / performance showcase** of the sample-app series. Imagine it lives behind auth: no SEO, no SSR, just a client-rendered Vite app that stays smooth while data pours in.

## The claims this app proves

- **Scale without a framework.** The store holds up to **50,000 events** (seeded with 10,000, growing at ~20 events/sec) as one immutable, newest-first array of plain signals. The event log runs `@lit-labs/virtualizer` over the full list — only the on-screen rows exist in the DOM, and scroll position 0 is a live tail.
- **Fine-grained updates where they matter.** The three KPI tiles render **once**. After that, each feed tick updates three text nodes via the signals `watch()` directive (per-binding DOM update, zero component re-renders) and repaints three sparkline canvases via a direct `Signal.subtle.Watcher` subscription. Everything else uses the coarse `SignalWatcher` mixin — per the skill, `watch()` is a targeted optimization, not a default.
- **Paint discipline.** The latency chart and sparklines batch every repaint behind `requestAnimationFrame` — 4 data ticks or 40, one paint per frame, never a paint per event. Chart geometry follows `ResizeController` (`@lit-labs/observers`); long below-fold sections use `content-visibility: auto` so off-screen sections cost nothing.
- **The platform is the UI library.** Per-service detail panel is a native top-layer `<dialog>` (no portal, no focus-trap dependency). Filter chips are radios styled with `:has()`. Dashboard cards respond to their **container**, not the viewport. Theming is `oklch` tokens + `light-dark()` with dark as the default look.

Total client JS: **~28 KB gzipped** (lit + signals + virtualizer + observers + all app code).

## Commands

```bash
npm run dev       # Vite dev server → http://localhost:5173
npm run build     # production build → dist/
npm run preview   # serve the production build
npm test          # Vitest (node env): store, aggregation, feed — 25 tests
npm run check     # tsc --noEmit
```

## How it works

```
index.html                 CSR shell: theme init + <pulse-app>
src/main.ts                seeds 10k events, starts the feed, defines the app
src/styles.css             layered global CSS: oklch tokens, light-dark(), @property
src/state/telemetry.ts     the whole store: signals + computeds, a plain module
src/state/aggregate.ts     pure window/percentile/bucket math (fully unit-tested)
src/state/subscribe.ts     signal -> imperative callback bridge (for canvases)
src/services/feed.ts       mock telemetry generator (~20 ev/s, deterministic counts)
src/components/pulse-app.ts    shell — only re-renders on pause/resume
src/components/kpi-tile.ts     watch() value + rAF-batched canvas sparkline
src/components/latency-chart.ts p50/p95 canvas chart, ResizeController, crosshair
src/components/event-log.ts    virtualizer over 10k+ rows + signals-computed filter
src/components/service-grid.ts below-fold service cards + native <dialog> detail
```

## Patterns worth stealing

- **Bounded immutable append.** Signal-held arrays must be replaced, never mutated — but a high-churn feed would copy 50k elements per event. The fix: batch per tick, prepend once, truncate once (`src/state/telemetry.ts#ingest`). One array copy per tick (4/sec), capped at `MAX_EVENTS = 50_000` with the oldest sliced off. Identity changes on every update, so computeds and `guard()`-style checks stay correct.
- **Newest-first as a performance invariant.** Every windowed aggregation (`rate`, `error %`, `p95`, buckets, per-service rollups) walks the array and **early-exits at the window edge** — KPI cost is proportional to the window, not the 50k backlog.
- **Freeze the tape on pause.** The store clock only advances via `ingest()`. Pausing the feed freezes rates and percentiles instead of letting them decay to zero — a nicer semantic and free of wall-clock timers.
- **`watch()` + a subscription bridge for canvas.** `@lit-labs/signals` has no standalone `effect()`; `src/state/subscribe.ts` is a 20-line `Signal.subtle.Watcher` wrapper (using the same polyfill copy the directives use) that lets imperative paint code react to signals — coalesced per microtask, then rAF-batched by the caller.
- **Registered viz tokens for canvas.** Unregistered custom properties compute to the raw `light-dark(...)` token stream, which canvas can't parse. Registering them with `@property { syntax: '<color>' }` makes `getComputedStyle()` return a resolved absolute color — one draw path serves both themes.
- **Deterministic mock feeds.** Event *counts* derive from rate x interval with fractional carry; only *content* is random, and the RNG is injectable. Tests assert exact throughput under `vi.useFakeTimers()` with zero flakiness.

## Dataviz notes

Chart colors are the validated dataviz reference palette (slot 1 blue / slot 2 orange, per-mode steps), re-validated with the palette validator against this app's actual chart surfaces — all checks pass in both themes (worst-pair CVD dE 24.7 light / 26.8 dark; contrast >= 3:1). Status hues (good/warn/critical) never appear without a text label. Values and labels wear text tokens, never series colors; the p50/p95 chart carries a legend, labeled axes, and a crosshair tooltip; the event log doubles as the table view of the underlying data.

## Testing stance

Vitest runs in the **node** environment and covers the data layer: rate windows, nearest-rank p95, bucket edges, filter computeds, bounded append, pause semantics, and feed pacing with fake timers. Component rendering is deliberately untested here (the skill's browser-mode setup needs a Playwright download); the component layer stays thin over the tested store to keep that tradeoff cheap.
