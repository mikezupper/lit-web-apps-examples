import { LitElement, html, css, nothing, type PropertyValues } from 'lit';
import { customElement, property, query } from 'lit/decorators.js';
import { uiEvent } from './events.js';

/**
 * A modal dialog wrapping the native `<dialog>` element: real top layer,
 * native focus trapping, inert background, Escape handling — no portal, no
 * focus-trap library.
 *
 * Open imperatively (`el.showModal()` / `el.close()`) or declaratively via
 * the reflected `open` attribute. Set `light-dismiss` to opt in to native
 * click-outside closing (`closedby="any"`).
 *
 * Style the scrim from outside via `ui-dialog::part(dialog)::backdrop`;
 * by default it uses the `--ui-backdrop` token.
 *
 * Theming: consumes `--ui-*` tokens only (see tokens.css).
 *
 * @slot header - Dialog title area.
 * @slot - Dialog body content.
 * @slot footer - Action row (buttons).
 *
 * @csspart dialog - The native `<dialog>` (also the `::backdrop` hook).
 * @csspart header - Header wrapper.
 * @csspart body - Body wrapper.
 * @csspart footer - Footer wrapper.
 *
 * @fires {CustomEvent<{returnValue: string}>} ui-close - After the dialog
 *   closes (Escape, light dismiss, or close()). Composed, unlike the native
 *   close event, so it crosses shadow boundaries.
 */
@customElement('ui-dialog')
export class UiDialog extends LitElement {
  static styles = css`
    :host {
      display: contents;
      font-family: var(--ui-font);
    }

    dialog {
      inline-size: min(32rem, calc(100dvw - 2 * var(--ui-space-4)));
      max-block-size: calc(100dvh - 2 * var(--ui-space-6));
      padding: 0;
      border: 1px solid var(--ui-color-border);
      border-radius: var(--ui-radius-lg);
      background: var(--ui-color-surface-raised);
      color: var(--ui-color-text);
      box-shadow: var(--ui-shadow-2);
    }
    dialog::backdrop {
      background: var(--ui-backdrop);
    }

    /* Entry/exit via @starting-style + allow-discrete — the standard
       no-JS-timing pattern for top-layer elements. */
    dialog {
      opacity: 1;
      transform: none;
      transition:
        opacity var(--ui-transition-slow),
        transform var(--ui-transition-slow),
        display var(--ui-transition-slow) allow-discrete,
        overlay var(--ui-transition-slow) allow-discrete;
    }
    dialog:not([open]) {
      opacity: 0;
      transform: translateY(0.5rem) scale(0.98);
    }
    @starting-style {
      dialog[open] {
        opacity: 0;
        transform: translateY(0.5rem) scale(0.98);
      }
    }
    dialog::backdrop {
      transition:
        background-color var(--ui-transition-slow),
        overlay var(--ui-transition-slow) allow-discrete,
        display var(--ui-transition-slow) allow-discrete;
    }
    @media (prefers-reduced-motion: reduce) {
      dialog,
      dialog::backdrop {
        transition: none;
      }
    }

    header {
      padding-block: var(--ui-space-4);
      padding-inline: var(--ui-space-5);
      border-block-end: 1px solid var(--ui-color-border);
      font-size: var(--ui-text-lg);
      font-weight: var(--ui-weight-semibold);
      text-wrap: balance;
    }
    .body {
      padding-block: var(--ui-space-4);
      padding-inline: var(--ui-space-5);
      line-height: var(--ui-leading);
      overflow: auto;
      overscroll-behavior: contain;
    }
    footer {
      display: flex;
      justify-content: flex-end;
      gap: var(--ui-space-2);
      padding-block: var(--ui-space-4);
      padding-inline: var(--ui-space-5);
      border-block-start: 1px solid var(--ui-color-border);
    }
  `;

  /**
   * Whether the dialog is open. Reflected; setting it programmatically
   * calls showModal()/close() on the native element.
   */
  @property({ type: Boolean, reflect: true }) open = false;

  /**
   * Opt in to native light dismiss: clicking the backdrop closes the
   * dialog (`closedby="any"` on the native element).
   */
  @property({ type: Boolean, attribute: 'light-dismiss' }) lightDismiss = false;

  /** Return value from the last close, mirroring HTMLDialogElement. */
  returnValue = '';

  @query('dialog') private _dialog?: HTMLDialogElement;

  /** Opens the dialog as a modal (top layer, inert background). */
  showModal(): void {
    this.open = true;
  }

  /** Closes the dialog, optionally with a return value. */
  close(returnValue?: string): void {
    // Delegate to the native element so the close event fires exactly once.
    if (this._dialog?.open) this._dialog.close(returnValue);
    else this.open = false;
  }

  protected updated(changed: PropertyValues<this>): void {
    if (changed.has('open') && this._dialog) {
      if (this.open && !this._dialog.open) this._dialog.showModal();
      else if (!this.open && this._dialog.open) this._dialog.close();
    }
  }

  render() {
    return html`
      <dialog
        part="dialog"
        closedby=${this.lightDismiss ? 'any' : nothing}
        @close=${this.#onClose}
      >
        <header part="header"><slot name="header"></slot></header>
        <div class="body" part="body"><slot></slot></div>
        <footer part="footer"><slot name="footer"></slot></footer>
      </dialog>
    `;
  }

  #onClose(): void {
    this.returnValue = this._dialog?.returnValue ?? '';
    this.open = false;
    this.dispatchEvent(uiEvent('ui-close', { returnValue: this.returnValue }));
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'ui-dialog': UiDialog;
  }
}
