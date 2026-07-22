# lit-tasks

A kanban board (To Do / Doing / Done) built as a client-rendered Lit app —
the interactivity showcase for the **lit-web-apps** skill. Everything a
"rich" React app normally imports a library for is done here with the
platform plus three small Lit packages.

## The claims this app proves

| Usually needs… | Here it is… |
|---|---|
| Redux/Zustand + provider wrappers | A plain module of `@lit-labs/signals` (`src/state/board.ts`) — `signal`/`computed`, immutable updates, synchronous localStorage persistence. Components subscribe via the `SignalWatcher` mixin. |
| framer-motion / FLIP libraries | `@lit-labs/motion`'s `animate()` directive on each list item. Reorders FLIP automatically; **cross-column moves use the `id`/`inId` "magic move"** so a card visibly flies from one column to the other. `AnimateController` centralizes timing and disables motion under `prefers-reduced-motion`. |
| dnd-kit / react-dnd | A ~150-line reusable reactive controller (`src/controllers/drag-controller.ts`) on pointer events + `setPointerCapture`. Generic over payload and drop-target types; the board supplies `hitTest` (via `shadowRoot.elementsFromPoint`) and `onDrop`. Esc cancels. |
| react-hook-form / Formik | Form-associated custom elements (`src/components/fields/`): `static formAssociated`, `ElementInternals.setFormValue` / `setValidity`, `formResetCallback`, `formDisabledCallback`, `formStateRestoreCallback`. The dialog form is plain `<form>` + `FormData` + **native constraint validation** — an empty title blocks submit with the browser's own UI. |
| Portal components (`createPortal`) | Zero portal code. The create/edit form lives in a native `<dialog>` (`showModal()`: top layer, focus trap, `::backdrop`). Each card's context menu is a Popover API popover (`popovertarget`): light dismiss, Esc, implicit anchor — positioned with CSS anchor positioning. |
| Accessibility bolt-ons | Cards are focusable: Arrow keys move them between/within columns, Enter edits, Delete removes; visible ◀ ▶ buttons mirror the same actions; focus is restored after a cross-column re-render; moves are announced through an `aria-live` region. |

TypeScript is strict throughout; custom events are typed via a global
`HTMLElementEventMap` declaration (`src/events.ts`), and every element
registers itself in `HTMLElementTagNameMap`.

The CSS is platform-modern per the **modern-css** skill: `@layer`
architecture, one-hue `oklch()` token system with `light-dark()` (both
themes from the first commit), a container query for board stacking,
`:has()` for the empty-column hint and the form-level error, `@starting-style`
entry/exit transitions for dialog and popover, `field-sizing: content` on the
textarea, and a reduced-motion kill switch.

## Commands

```sh
npm install
npm run dev        # vite dev server
npm run build      # production build to dist/
npm run preview    # serve the build
npm test           # vitest (node env) — signals store logic
npm run typecheck  # tsc --noEmit
```

## Patterns worth stealing

- **Store = module** — `src/state/board.ts`. Signals + exported mutator
  functions; `commit()` pairs every immutable `set()` with a persistence
  write. Defensive `deserialize()` so corrupt storage can never brick the app.
  `resetBoard()` makes the module trivially testable (see `board.test.ts`,
  which runs in plain Node with a mocked `localStorage` — no browser
  download).
- **`DragController`** — `src/controllers/drag-controller.ts`. Drag logic as
  a host-agnostic reactive controller; the host reads `controller.session`
  in `render()` to draw the ghost and drop indicators declaratively.
- **`FieldBase`** — `src/components/fields/field-base.ts`. One base class
  carries the whole ElementInternals contract; concrete fields only override
  `fieldValidity()` and `render()`.
- **Insertion indicator without layout shift** — the drop line is an
  absolutely-positioned `::before`, so hit-testing stays stable under the
  pointer while `animate()` keeps FLIP measurements clean.
- **tsconfig is load-bearing** — `"experimentalDecorators": true` and
  `"useDefineForClassFields": false`. Without them, class fields shadow
  Lit's reactive accessors and reactivity silently dies.

## Deliberate scope notes

- **CSR only.** No SSR/SSG, so no `@lit-labs/ssr-client` hydrate-support
  import (that constraint applies only to server-rendered apps).
- **Tests cover store logic only** (Vitest, node environment). Component
  tests would use Vitest browser mode per the lit-web-apps testing
  reference; intentionally not configured here to keep the sample free of a
  Playwright download.
- Exactly one `signal-polyfill` copy in the graph (`npm ls signal-polyfill`)
  — duplicates silently partition signal reactivity.
