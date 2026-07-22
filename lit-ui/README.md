# @lit-ui/core

A small design system built with [Lit](https://lit.dev) that demonstrates one
claim end to end: **a design system built on standard custom elements outlives
framework choices.**

Every component here is a plain custom element. It works in a static HTML
page, a Lit app, a Rails view, or (someday) whatever replaces today's
frameworks — because the "framework" is the browser: Shadow DOM for
encapsulation, ElementInternals for form participation and states, the
Popover API and `<dialog>` for top-layer overlays (no portals), CSS custom
properties for theming, and Declarative Shadow DOM for server rendering.
The SSR tests in this repo run in **plain Node with no DOM at all** — the
same components that power a client app render to hydratable HTML on a
server.

## Components

| Tag | What it is |
|---|---|
| `ui-button` | Variants/sizes via reflected attributes, loading via `:state(loading)` |
| `ui-input` | Fully form-associated text input (ElementInternals FACE) |
| `ui-select` | Form-associated dropdown; Popover-API listbox, keyboard nav |
| `ui-dialog` | Native `<dialog>` wrapper: top layer, focus trap, `::backdrop` hook |
| `ui-card` | Structural slots + parts, container-query responsive padding |

## Commands

```sh
npm install
npm run dev        # vite dev server → open /demo/index.html
npm test           # SSR-safety tests (plain Node, @lit-labs/ssr)
npm run typecheck  # tsc --noEmit
npm run build      # emit dist/ (the exports map targets)
npm run manifest   # regenerate custom-elements.json
```

## Theming contract

Components consume `var(--ui-*)` tokens **only** — no component hardcodes a
brand value. Ship `tokens.css` (or your own token sheet) and override
anything, globally or per subtree; inherited custom properties pierce shadow
roots. All color is oklch; light/dark is automatic via `color-scheme` +
`light-dark()` — override `--ui-hue` and the whole system rebrands.

### Tokens

| Token | Role |
|---|---|
| `--ui-hue` | Brand hue (registered via `@property`, animatable) |
| `--ui-accent-1` … `--ui-accent-9` | oklch accent lightness ramp |
| `--ui-color-accent`, `-hover`, `-active`, `-subtle` | Semantic accent roles (scheme-aware) |
| `--ui-color-on-accent` | Text/icon color on accent surfaces |
| `--ui-color-danger`, `-hover`, `--ui-color-on-danger` | Destructive role |
| `--ui-color-surface`, `--ui-color-surface-raised` | Page / raised surfaces |
| `--ui-color-text`, `--ui-color-text-muted` | Foreground (muted is color-mix derived) |
| `--ui-color-border`, `--ui-color-border-strong` | Hairlines / control borders |
| `--ui-color-focus-ring` | Focus outline color |
| `--ui-backdrop` | Dialog scrim |
| `--ui-space-1` … `--ui-space-6` | Space scale (0.25rem – 2rem) |
| `--ui-radius-sm/md/lg/full` | Corner radii |
| `--ui-font`, `--ui-text-sm/md/lg`, `--ui-leading`, `--ui-weight-*` | Typography |
| `--ui-shadow-1`, `--ui-shadow-2` | Elevation (layered, hue-tinted) |
| `--ui-transition-fast/slow` | Motion durations |

### `::part()` reference

| Component | Parts |
|---|---|
| `ui-button` | `base`, `label`, `spinner` |
| `ui-input` | `label`, `input`, `help`, `error` |
| `ui-select` | `label`, `trigger`, `value`, `listbox`, `option` |
| `ui-dialog` | `dialog` (also the `::backdrop` hook), `header`, `body`, `footer` |
| `ui-card` | `base`, `header`, `media`, `body`, `footer` |

Examples:

```css
ui-button::part(base) { border-radius: var(--ui-radius-full); }
ui-dialog::part(dialog)::backdrop { backdrop-filter: blur(8px); }
ui-button:state(loading) { filter: saturate(0.7); }   /* custom state */
```

### Custom events

All events bubble and are composed; details are typed in
`HTMLElementEventMap` (see `src/events.ts`), so `addEventListener` is fully
typed with zero imports.

| Event | Fired by | `detail` |
|---|---|---|
| `ui-input` | `ui-input` on every keystroke | `{ value: string }` |
| `ui-change` | `ui-input` (commit), `ui-select` (selection) | `{ value: string }` |
| `ui-close` | `ui-dialog` after closing | `{ returnValue: string }` |

## Form participation

`ui-input` and `ui-select` are form-associated custom elements
(`static formAssociated = true`): they appear in `FormData`, block submit
while invalid (mirroring `required` / `minlength` / `pattern` through
`setValidity()`), reset with the form (`formResetCallback`), restore after
bfcache/autofill (`formStateRestoreCallback`), honor `<fieldset disabled>`
(`formDisabledCallback`), and style themselves with the real
`:user-invalid` pseudo-class. The demo form's FormData dump is the proof.

## Package shape

- Per-component entry points (`@lit-ui/core/button.js`, …) plus a barrel;
  element-definition files are declared in `sideEffects` so bundlers keep
  registrations and shake everything else.
- `custom-elements.json` (Custom Elements Manifest, generated from JSDoc via
  `@custom-elements-manifest/analyzer --litelement`) powers editor
  completions, docs, and downstream tooling.

## Notes & graceful degradation

- The `ui-select` listbox uses CSS anchor positioning (Baseline newly
  available). Engines without it still get a functional top-layer popover
  (centered) — function degrades gracefully, never breaks.
- `ui-dialog`'s `light-dismiss` attribute maps to the native
  `closedby="any"`, a progressive enhancement; without support the dialog
  still closes via Escape and its own buttons.
- Entry/exit animations use `@starting-style` + `transition-behavior:
  allow-discrete` and are disabled under `prefers-reduced-motion`.
