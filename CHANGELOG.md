# Changelog

A record of every rebuild of these examples against the [lit-web-apps skill](https://github.com/mikezupper/lit-web-apps-skill): which versions moved, what had to change in the apps, and how the result was verified. Newest first. The skill keeps its own [changelog](https://github.com/mikezupper/lit-web-apps-skill/blob/main/CHANGELOG.md) with the upstream findings behind each rebuild.

<!--
Entry template — copy to the top of the list:

## YYYY-MM-DD — <one-line headline>

**Highlights**
- The two to four changes a reader must know about.

### Dependency changes
| Package | Before | After | Apps |

### Code changes
- `app/file` — what changed and why (or "None").

### Verified
- What was run per app, and what was not.
-->

## 2026-12-18 — Hono 5, Vitest 5, TypeScript 6 (skill audit 2026-12)

**Highlights**
- **No source changes were needed.** All five apps moved across two major releases (Hono 4 → 5, Vitest 4 → 5) with only `package.json` and lockfile edits.
- **TypeScript moved from 7 back to 6** to match the skill's pin: TypeScript 7 removed the JS compiler API that `lit-analyzer` needs. The apps themselves compile on either.
- **`@types/node` stays on 24 in the SSR apps.** `@lit-labs/ssr` 4.1.0 rejects `@types/node` 25 and 26 at install time.
- **Node ≥ 22.12 is now required** (Hono 5, Vitest 5); each app declares it in `engines`.

### Dependency changes

| Package | Before | After | Apps |
|---|---|---|---|
| `hono` | ^4.12.31 | ^5.0.3 | lit-launch, lit-shop |
| `@hono/node-server` | ^2.0.11 | ^2.1.13 | lit-launch, lit-shop |
| `vitest` | ^4.1.10 | ^5.1.2 | all |
| `vite` | ^8.1.5 | ^8.4.4 | all |
| `typescript` | ^7.0.2 | ^6.0.3 | all |
| `tsx` | ^4.23.1 | ^4.23.16 | lit-launch, lit-shop |
| `@types/node` | ^24.13.3 | ^24.19.5 | lit-launch, lit-shop, lit-ui (capped by `@lit-labs/ssr`) |
| `@types/node` | ^24.13.3 / ^26.1.1 | ^26.6.12 | lit-pulse, lit-tasks |
| `@lit-labs/signals` | ^0.1.3 | ^0.3.0 | lit-pulse |
| `@lit-labs/observers` | ^2.0.6 | ^2.1.0 | lit-pulse |
| `@custom-elements-manifest/analyzer` | ^0.10.4 | ^0.11.0 | lit-ui |

`lit`, `@lit/context`, `@lit/task`, `@lit-labs/ssr`, `@lit-labs/ssr-client`, `@lit-labs/motion` and `@lit-labs/virtualizer` were already at their latest releases.

### Code changes
- None in `src/`, `server/` or `scripts/`.
- Every `package.json` gained `"engines": { "node": ">=22.12" }`; lockfiles regenerated.
- `README.md` — Node prerequisite raised to 22.12; links this changelog.

### Verified
Run on Node 26.15 from clean installs:

| App | Typecheck | Tests | Build | Served over HTTP |
|---|---|---|---|---|
| lit-launch | pass | 4 pass | 5 pages + 404 prerendered | dev server (`/` 200, unknown route 404), `vite preview` |
| lit-tasks | pass | 17 pass | pass | `vite` dev, `vite preview` |
| lit-pulse | pass | 25 pass | pass | `vite` dev, `vite preview` |
| lit-shop | pass | 21 pass | 3 pages + 404 prerendered | prod and dev servers: SSG `/` and `/category/desk`, per-request SSR `/products/:id`, CSR `/cart` and `/checkout`, 404, `sitemap.xml` |
| lit-ui | pass | 7 pass | `tsc` emit + manifest regenerated (unchanged) | `vite` dev at `/demo/` |

74 tests pass in total. Server-rendered responses were checked for Declarative Shadow DOM output.

**Not run:** no page was opened in a real browser, so client-side hydration and interaction were not re-checked in this pass.

## 2026-07-23 — Relicense

- Relicensed from MIT to CC BY 4.0, matching html-tags-com.

## 2026-07-22 — Initial release

- Five verified example apps for the lit-web-apps skill: lit-launch, lit-tasks, lit-pulse, lit-shop, lit-ui.
- Fixed invisible prerendered pages by removing a blanket `:not(:defined)` hide rule.
