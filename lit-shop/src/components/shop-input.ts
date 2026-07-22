import { LitElement, html, css, nothing } from 'lit';
import { customElement, property } from 'lit/decorators.js';
import { live } from 'lit/directives/live.js';

/**
 * Form-associated custom element (FACE). Participates natively in <form>:
 * appears in FormData, blocks submit while invalid, resets with the form.
 * Validity is mirrored from the inner native input onto ElementInternals, so
 * the HOST matches :user-invalid / :user-valid and anchors the native
 * validation popup. Client-only (used on the CSR checkout page).
 */
@customElement('shop-input')
export class ShopInput extends LitElement {
  static formAssociated = true;
  static shadowRootOptions = { ...LitElement.shadowRootOptions, delegatesFocus: true };

  static styles = css`
    :host {
      display: block;
    }
    label {
      display: grid;
      gap: 0.3rem;
    }
    .label {
      font-size: 0.85rem;
      font-weight: 600;
      color: var(--text-muted);
    }
    input {
      font: inherit;
      color: inherit;
      background: var(--surface);
      border: 1px solid var(--border);
      border-radius: 0.55rem;
      padding: 0.55rem 0.75rem;
      inline-size: 100%;
      transition: border-color 0.15s ease-out;
    }
    input:focus-visible {
      outline: 2px solid var(--brand);
      outline-offset: 1px;
    }
    /* Host-level :user-invalid — only after the user has interacted. */
    :host(:user-invalid) input {
      border-color: var(--danger);
      outline-color: var(--danger);
    }
    :host(:user-valid) input {
      border-color: color-mix(in oklch, var(--brand) 55%, var(--border));
    }
    .error {
      display: none;
      color: var(--danger);
      font-size: 0.8rem;
    }
    :host(:user-invalid) .error {
      display: block;
    }
  `;

  @property() label = '';
  @property() name = '';
  @property() type = 'text';
  @property() value = '';
  @property({ type: Boolean }) required = false;
  @property() pattern = '';
  @property() autocomplete = '';
  @property() placeholder = '';
  /** Human message shown (and reported) when the field is invalid. */
  @property() hint = '';

  #internals = this.attachInternals();

  get #input(): HTMLInputElement | null {
    return this.renderRoot?.querySelector('input') ?? null;
  }

  updated() {
    this.#syncValidity();
  }

  #syncValidity() {
    const input = this.#input;
    if (!input) return;
    this.#internals.setFormValue(this.value);
    if (input.validity.valid) {
      this.#internals.setValidity({});
    } else {
      this.#internals.setValidity(
        input.validity,
        this.hint || input.validationMessage,
        input,
      );
    }
  }

  formResetCallback() {
    this.value = '';
  }

  formDisabledCallback(disabled: boolean) {
    const input = this.#input;
    if (input) input.disabled = disabled;
  }

  formStateRestoreCallback(state: string | File | FormData | null) {
    if (typeof state === 'string') this.value = state;
  }

  render() {
    return html`
      <label>
        <span class="label">${this.label}${this.required ? ' *' : ''}</span>
        <input
          .value=${live(this.value)}
          type=${this.type}
          name=${this.name || nothing}
          ?required=${this.required}
          pattern=${this.pattern || nothing}
          placeholder=${this.placeholder || nothing}
          autocomplete=${this.autocomplete || nothing}
          @input=${(e: InputEvent) => (this.value = (e.target as HTMLInputElement).value)}
        >
        <span class="error" aria-live="polite">${this.hint || 'Please fill out this field.'}</span>
      </label>
    `;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'shop-input': ShopInput;
  }
}
