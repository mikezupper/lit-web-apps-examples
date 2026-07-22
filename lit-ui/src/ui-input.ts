import { LitElement, html, css, nothing, type PropertyValues } from 'lit';
import { customElement, property } from 'lit/decorators.js';
import { live } from 'lit/directives/live.js';
import { uiEvent } from './events.js';

export type UiInputType = 'text' | 'email' | 'password' | 'search' | 'url' | 'tel';

/**
 * A fully form-associated text input (FACE). Participates in native forms
 * via ElementInternals: appears in FormData, blocks submit when invalid,
 * resets with the form, restores after bfcache/autofill, and works with
 * `<label for>`.
 *
 * Validity mirrors `required` / `minlength` / `pattern` through
 * `setValidity()`, so `form.reportValidity()` and `:user-invalid` behave
 * exactly like they do for native inputs.
 *
 * Theming: consumes `--ui-*` tokens only (see tokens.css).
 *
 * @slot help - Persistent help text below the control.
 * @slot error - Error content, revealed (pure CSS) only while `:user-invalid`.
 *
 * @csspart label - The rendered `<label>`.
 * @csspart input - The inner native `<input>`.
 * @csspart help - Wrapper around the help slot.
 * @csspart error - Wrapper around the error slot.
 *
 * @fires {CustomEvent<{value: string}>} ui-input - On every keystroke.
 * @fires {CustomEvent<{value: string}>} ui-change - When the value is committed (blur/Enter).
 */
@customElement('ui-input')
export class UiInput extends LitElement {
  /** Opt in to native form participation. */
  static formAssociated = true;

  static shadowRootOptions = {
    ...LitElement.shadowRootOptions,
    delegatesFocus: true,
  };

  static styles = css`
    :host {
      display: block;
      font-family: var(--ui-font);
      color: var(--ui-color-text);
    }
    :host([hidden]) {
      display: none;
    }

    label {
      display: block;
      font-size: var(--ui-text-sm);
      font-weight: var(--ui-weight-medium);
      margin-block-end: var(--ui-space-1);
    }

    input {
      inline-size: 100%;
      font: inherit;
      font-size: var(--ui-text-md);
      line-height: var(--ui-leading);
      color: var(--ui-color-text);
      background: var(--ui-color-surface);
      padding-block: var(--ui-space-2);
      padding-inline: var(--ui-space-3);
      border: 1px solid var(--ui-color-border-strong);
      border-radius: var(--ui-radius-md);
      transition: border-color var(--ui-transition-fast);
    }
    input::placeholder {
      color: var(--ui-color-text-muted);
    }
    input:focus-visible {
      outline: 2px solid var(--ui-color-focus-ring);
      outline-offset: -1px;
    }

    /* Native interaction-aware invalid styling: the HOST matches
       :user-invalid because ElementInternals wired us into the form. */
    :host(:user-invalid) input {
      border-color: var(--ui-color-danger);
    }
    :host(:user-invalid) input:focus-visible {
      outline-color: var(--ui-color-danger);
    }

    :host(:disabled) {
      opacity: 0.55;
    }
    :host(:disabled) input {
      cursor: not-allowed;
    }

    .help,
    .error {
      font-size: var(--ui-text-sm);
      margin-block-start: var(--ui-space-1);
    }
    .help {
      color: var(--ui-color-text-muted);
    }
    .error {
      display: none;
      color: var(--ui-color-danger);
    }
    :host(:user-invalid) .error {
      display: block;
    }
  `;

  #internals = this.attachInternals();
  #defaultValue = '';

  /** Form field name (reflected — the form reads the content attribute). */
  @property({ reflect: true, useDefault: true }) name = '';

  /** Current value; what the form submits. */
  @property() value = '';

  /** Input type. */
  @property() type: UiInputType = 'text';

  /** Visible label rendered inside the shadow root (same-root a11y). */
  @property() label = '';

  /** Placeholder text. */
  @property() placeholder = '';

  /** Constraint: value must be non-empty. */
  @property({ type: Boolean }) required = false;

  /** Constraint: minimum length. 0 disables the check. */
  @property({ type: Number }) minlength = 0;

  /** Constraint: regular expression the whole value must match. */
  @property() pattern = '';

  /** Disabled state (also driven by fieldset via formDisabledCallback). */
  @property({ type: Boolean, reflect: true }) disabled = false;

  /** The element's ValidityState, mirroring native inputs. */
  get validity(): ValidityState {
    return this.#internals.validity;
  }

  /** The current validation message. */
  get validationMessage(): string {
    return this.#internals.validationMessage;
  }

  /** The owning form, if any. */
  get form(): HTMLFormElement | null {
    return this.#internals.form;
  }

  checkValidity(): boolean {
    return this.#internals.checkValidity();
  }

  reportValidity(): boolean {
    return this.#internals.reportValidity();
  }

  override connectedCallback(): void {
    super.connectedCallback();
    // Snapshot for formResetCallback — the value the element mounted with.
    this.#defaultValue = this.value;
  }

  protected willUpdate(changed: PropertyValues<this>): void {
    if (
      changed.has('value') ||
      changed.has('required') ||
      changed.has('minlength') ||
      changed.has('pattern')
    ) {
      // Safe on the server: ElementInternals is shimmed (inert) by
      // @lit-labs/ssr-dom-shim and the anchor is undefined there.
      this.#internals.setFormValue(this.value);
      this.#syncValidity();
    }
  }

  #syncValidity(): void {
    const valueMissing = this.required && this.value.length === 0;
    const tooShort =
      this.minlength > 0 && this.value.length > 0 && this.value.length < this.minlength;
    let patternMismatch = false;
    if (this.pattern && this.value.length > 0) {
      try {
        patternMismatch = !new RegExp(`^(?:${this.pattern})$`, 'v').test(this.value);
      } catch {
        patternMismatch = false; // Invalid pattern: ignore, like the platform.
      }
    }

    const message = valueMissing
      ? 'Please fill out this field.'
      : tooShort
        ? `Please use at least ${this.minlength} characters (you used ${this.value.length}).`
        : patternMismatch
          ? 'Please match the requested format.'
          : '';

    this.#internals.setValidity(
      { valueMissing, tooShort, patternMismatch },
      message,
      this.#input,
    );
  }

  get #input(): HTMLInputElement | undefined {
    return this.renderRoot?.querySelector('input') ?? undefined;
  }

  render() {
    return html`
      ${this.label
        ? html`<label part="label" for="control">${this.label}</label>`
        : nothing}
      <input
        id="control"
        part="input"
        type=${this.type}
        placeholder=${this.placeholder || nothing}
        ?disabled=${this.disabled}
        aria-required=${this.required ? 'true' : nothing}
        .value=${live(this.value)}
        @input=${this.#onInput}
        @change=${this.#onChange}
      />
      <div class="help" part="help"><slot name="help"></slot></div>
      <div class="error" part="error" aria-live="polite"><slot name="error"></slot></div>
    `;
  }

  #onInput(event: InputEvent): void {
    this.value = (event.target as HTMLInputElement).value;
    this.dispatchEvent(uiEvent('ui-input', { value: this.value }));
  }

  #onChange(): void {
    this.dispatchEvent(uiEvent('ui-change', { value: this.value }));
  }

  /* ------------------------- Form lifecycle ------------------------- */

  /** Called when the owning form resets. */
  formResetCallback(): void {
    this.value = this.#defaultValue;
  }

  /** Called on bfcache navigation / browser autofill restore. */
  formStateRestoreCallback(state: string | File | FormData | null): void {
    if (typeof state === 'string') this.value = state;
  }

  /** Called when an ancestor fieldset/form disables us. */
  formDisabledCallback(disabled: boolean): void {
    this.disabled = disabled;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'ui-input': UiInput;
  }
}
