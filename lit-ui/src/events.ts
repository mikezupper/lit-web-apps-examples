/**
 * Typed custom events for @lit-ui/core.
 *
 * Events are the public API surface as much as properties: lowercase-kebab
 * names, always `bubbles: true, composed: true`, documented detail types.
 * Declaring them in HTMLElementEventMap makes `addEventListener('ui-change')`
 * fully typed for every consumer.
 */

/** Detail payload for `ui-input` / `ui-change` on value-bearing controls. */
export interface UiValueDetail {
  value: string;
}

/** Detail payload for `ui-close` on `<ui-dialog>`. */
export interface UiCloseDetail {
  returnValue: string;
}

declare global {
  interface HTMLElementEventMap {
    /** Fired on every keystroke in `<ui-input>`. */
    'ui-input': CustomEvent<UiValueDetail>;
    /** Fired when a `<ui-input>` or `<ui-select>` value is committed. */
    'ui-change': CustomEvent<UiValueDetail>;
    /** Fired when a `<ui-dialog>` closes (Escape, light dismiss, or close()). */
    'ui-close': CustomEvent<UiCloseDetail>;
  }
}

/** Helper enforcing the composed-bubbling convention for app-level events. */
export const uiEvent = <T>(name: string, detail: T): CustomEvent<T> =>
  new CustomEvent(name, { detail, bubbles: true, composed: true });
