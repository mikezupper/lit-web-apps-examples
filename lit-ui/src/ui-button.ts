import { LitElement, html, css, nothing, type PropertyValues } from 'lit';
import { customElement, property } from 'lit/decorators.js';

export type UiButtonVariant = 'primary' | 'ghost' | 'danger';
export type UiButtonSize = 'sm' | 'md' | 'lg';
export type UiButtonType = 'button' | 'submit' | 'reset';

/**
 * A themable button. Variants and sizes are reflected attributes (styling
 * hooks for consumers); the loading state is an ElementInternals custom
 * state, so consumers can target `ui-button:state(loading)` with zero
 * attribute churn.
 *
 * Theming: consumes `--ui-*` tokens only (see tokens.css).
 *
 * `type="submit"` / `type="reset"` participate in the nearest light-DOM
 * form via `requestSubmit()` / `reset()` — shadow DOM does not swallow it.
 *
 * @slot - The button label.
 * @slot start - Leading icon or adornment.
 * @slot end - Trailing icon or adornment.
 *
 * @csspart base - The inner native `<button>`.
 * @csspart label - The `<span>` wrapping the default slot.
 * @csspart spinner - The loading spinner (rendered only while `loading`).
 *
 * @cssstate loading - Set while `loading` is true; target with `ui-button:state(loading)`.
 */
@customElement('ui-button')
export class UiButton extends LitElement {
  static shadowRootOptions = {
    ...LitElement.shadowRootOptions,
    delegatesFocus: true,
  };

  static styles = css`
    :host {
      display: inline-block;
    }
    :host([hidden]) {
      display: none;
    }

    button {
      position: relative;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      gap: var(--ui-space-2);
      inline-size: 100%;
      font-family: var(--ui-font);
      font-size: var(--ui-text-md);
      font-weight: var(--ui-weight-medium);
      line-height: var(--ui-leading);
      padding-block: var(--ui-space-2);
      padding-inline: var(--ui-space-4);
      min-block-size: 44px;
      border: 1px solid transparent;
      border-radius: var(--ui-radius-md);
      cursor: pointer;
      touch-action: manipulation;
      transition:
        background-color var(--ui-transition-fast),
        border-color var(--ui-transition-fast),
        color var(--ui-transition-fast);
    }
    button:focus-visible {
      outline: 2px solid var(--ui-color-focus-ring);
      outline-offset: 2px;
    }
    button:disabled {
      cursor: not-allowed;
      opacity: 0.55;
    }

    /* Sizes. */
    :host([size='sm']) button {
      font-size: var(--ui-text-sm);
      padding-block: var(--ui-space-1);
      padding-inline: var(--ui-space-3);
      min-block-size: 36px;
      border-radius: var(--ui-radius-sm);
    }
    :host([size='lg']) button {
      font-size: var(--ui-text-lg);
      padding-block: var(--ui-space-3);
      padding-inline: var(--ui-space-5);
    }

    /* Variants. */
    :host([variant='primary']) button {
      background: var(--ui-color-accent);
      color: var(--ui-color-on-accent);
    }
    :host([variant='primary']) button:not(:disabled):hover {
      background: var(--ui-color-accent-hover);
    }
    :host([variant='primary']) button:not(:disabled):active {
      background: var(--ui-color-accent-active);
    }

    :host([variant='ghost']) button {
      background: transparent;
      color: var(--ui-color-accent);
      border-color: var(--ui-color-border);
    }
    :host([variant='ghost']) button:not(:disabled):hover {
      background: color-mix(in oklch, var(--ui-color-accent) 10%, transparent);
      border-color: var(--ui-color-border-strong);
    }

    :host([variant='danger']) button {
      background: var(--ui-color-danger);
      color: var(--ui-color-on-danger);
    }
    :host([variant='danger']) button:not(:disabled):hover {
      background: var(--ui-color-danger-hover);
    }

    /* Loading — driven by the :state() custom state, not an attribute. */
    :host(:state(loading)) button {
      cursor: progress;
    }
    :host(:state(loading)) .label,
    :host(:state(loading)) ::slotted(*) {
      opacity: 0.4;
    }

    .spinner {
      position: absolute;
      inset-block-start: calc(50% - 0.5em);
      inset-inline-start: calc(50% - 0.5em);
      inline-size: 1em;
      block-size: 1em;
      border-radius: var(--ui-radius-full);
      border: 2px solid color-mix(in oklch, currentColor 25%, transparent);
      border-block-start-color: currentColor;
      animation: spin 0.8s linear infinite;
    }
    @keyframes spin {
      to {
        transform: rotate(1turn);
      }
    }
    @media (prefers-reduced-motion: reduce) {
      .spinner {
        animation-duration: 1.6s;
      }
      button {
        transition: none;
      }
    }
  `;

  #internals = this.attachInternals();

  /** Visual variant. Reflected so consumers can select `ui-button[variant='danger']`. */
  @property({ reflect: true }) variant: UiButtonVariant = 'primary';

  /** Control size. Reflected styling hook. */
  @property({ reflect: true }) size: UiButtonSize = 'md';

  /** Disables the control. */
  @property({ type: Boolean, reflect: true }) disabled = false;

  /**
   * Shows the spinner and blocks activation. Exposed as the custom state
   * `:state(loading)` via ElementInternals rather than a reflected attribute.
   */
  @property({ type: Boolean }) loading = false;

  /** Form behavior on activation: 'button' (default), 'submit', or 'reset'. */
  @property() type: UiButtonType = 'button';

  protected updated(changed: PropertyValues<this>): void {
    // Custom-state sync is client-only by construction: updated() never runs
    // during server rendering.
    if (changed.has('loading')) {
      if (this.loading) this.#internals.states.add('loading');
      else this.#internals.states.delete('loading');
    }
  }

  render() {
    return html`
      <button
        part="base"
        type="button"
        ?disabled=${this.disabled}
        aria-busy=${this.loading ? 'true' : nothing}
        @click=${this.#onClick}
      >
        <slot name="start"></slot>
        <span class="label" part="label"><slot></slot></span>
        <slot name="end"></slot>
        ${this.loading
          ? html`<span class="spinner" part="spinner" aria-hidden="true"></span>`
          : nothing}
      </button>
    `;
  }

  #onClick(event: MouseEvent): void {
    if (this.loading || this.disabled) {
      event.preventDefault();
      event.stopPropagation();
      return;
    }
    if (this.type === 'button') return;
    const form = this.closest('form');
    if (!form) return;
    if (this.type === 'submit') form.requestSubmit();
    else form.reset();
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'ui-button': UiButton;
  }
}
