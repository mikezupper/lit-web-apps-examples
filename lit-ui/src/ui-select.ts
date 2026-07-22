import { LitElement, html, css, nothing, type PropertyValues } from 'lit';
import { customElement, property, state } from 'lit/decorators.js';
import { uiEvent } from './events.js';

interface UiSelectOption {
  value: string;
  label: string;
  disabled: boolean;
}

/**
 * A form-associated dropdown (FACE). Options are declared as light-DOM
 * native `<option>` children — markup-only usage, no JS required:
 *
 * ```html
 * <ui-select name="plan" label="Plan" required>
 *   <option value="free">Free</option>
 *   <option value="pro">Pro</option>
 * </ui-select>
 * ```
 *
 * The listbox is rendered with the Popover API: it lives in the top layer,
 * so it escapes overflow/z-index/shadow clipping with NO portal. Positioning
 * uses CSS anchor positioning with automatic flip fallbacks. Light dismiss
 * and Escape come free with `popover`.
 *
 * Keyboard: ArrowDown/ArrowUp/Home/End move the active option, Enter/Space
 * commit, Escape closes. Default host semantics are set through
 * `ElementInternals` (`role`, `ariaExpanded`, `ariaRequired`).
 *
 * Theming: consumes `--ui-*` tokens only (see tokens.css).
 *
 * @slot - Native `<option>` elements defining the choices (kept hidden;
 *   they are data, not presentation).
 *
 * @csspart label - The rendered `<label>`.
 * @csspart trigger - The button that opens the listbox.
 * @csspart value - The `<span>` showing the selected label / placeholder.
 * @csspart listbox - The popover listbox container.
 * @csspart option - Each rendered option.
 *
 * @fires {CustomEvent<{value: string}>} ui-change - When an option is committed.
 */
@customElement('ui-select')
export class UiSelect extends LitElement {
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

    .trigger {
      anchor-name: --ui-select-trigger;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: var(--ui-space-2);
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
      cursor: pointer;
      touch-action: manipulation;
      transition: border-color var(--ui-transition-fast);
    }
    .trigger:focus-visible {
      outline: 2px solid var(--ui-color-focus-ring);
      outline-offset: -1px;
    }
    :host(:user-invalid) .trigger {
      border-color: var(--ui-color-danger);
    }
    :host(:disabled) {
      opacity: 0.55;
    }
    :host(:disabled) .trigger {
      cursor: not-allowed;
    }

    .placeholder {
      color: var(--ui-color-text-muted);
    }

    .chevron {
      inline-size: 0.55em;
      block-size: 0.55em;
      flex: none;
      border-block-end: 2px solid var(--ui-color-text-muted);
      border-inline-end: 2px solid var(--ui-color-text-muted);
      transform: rotate(45deg) translateY(-15%);
      transition: transform var(--ui-transition-fast);
    }
    :host(:state(open)) .chevron {
      transform: rotate(225deg) translateY(-15%);
    }

    /* Top-layer listbox — Popover API, no portal. Anchor positioning pins
       it to the trigger; browsers without anchor support still get a
       functional (centered) top-layer popover. */
    .listbox {
      position: fixed;
      position-anchor: --ui-select-trigger;
      position-area: block-end span-inline-end;
      position-try-fallbacks: flip-block;
      inline-size: anchor-size(inline);
      margin: 0;
      margin-block-start: var(--ui-space-1);
      max-block-size: min(18rem, 40dvh);
      overflow: auto;
      overscroll-behavior: contain;
      padding: var(--ui-space-1);
      background: var(--ui-color-surface-raised);
      color: var(--ui-color-text);
      border: 1px solid var(--ui-color-border);
      border-radius: var(--ui-radius-md);
      box-shadow: var(--ui-shadow-2);
    }

    /* Entry/exit animation with @starting-style — no JS timing. */
    .listbox {
      opacity: 1;
      transition:
        opacity var(--ui-transition-fast),
        display var(--ui-transition-fast) allow-discrete,
        overlay var(--ui-transition-fast) allow-discrete;
    }
    .listbox:not(:popover-open) {
      opacity: 0;
    }
    @starting-style {
      .listbox:popover-open {
        opacity: 0;
      }
    }
    @media (prefers-reduced-motion: reduce) {
      .listbox,
      .chevron {
        transition: none;
      }
    }

    .option {
      display: flex;
      align-items: center;
      gap: var(--ui-space-2);
      padding-block: var(--ui-space-2);
      padding-inline: var(--ui-space-3);
      border-radius: var(--ui-radius-sm);
      cursor: pointer;
    }
    .option::before {
      content: '';
      inline-size: 1em;
      flex: none;
    }
    .option[aria-selected='true']::before {
      content: '\\2713';
      color: var(--ui-color-accent);
    }
    .option.active {
      background: color-mix(in oklch, var(--ui-color-accent) 14%, transparent);
    }
    .option[aria-disabled='true'] {
      opacity: 0.5;
      cursor: not-allowed;
    }
  `;

  #internals = this.attachInternals();
  #defaultValue = '';

  /** Form field name. */
  @property({ reflect: true, useDefault: true }) name = '';

  /** Currently selected option value; what the form submits. */
  @property() value = '';

  /** Visible label rendered inside the shadow root. */
  @property() label = '';

  /** Text shown while nothing is selected. */
  @property() placeholder = 'Select an option';

  /** Constraint: a value must be selected before the form submits. */
  @property({ type: Boolean }) required = false;

  /** Disabled state. */
  @property({ type: Boolean, reflect: true }) disabled = false;

  @state() private _options: UiSelectOption[] = [];
  @state() private _open = false;
  @state() private _activeIndex = -1;

  /** Label of the currently selected option — derived in willUpdate. */
  private _displayLabel = '';

  constructor() {
    super();
    // Default host semantics via ElementInternals — no sprouted attributes;
    // author-set ARIA on the host always wins. Shimmed (inert) during SSR.
    this.#internals.role = 'combobox';
    this.#internals.ariaHasPopup = 'listbox';
    this.#internals.ariaExpanded = 'false';
  }

  get validity(): ValidityState {
    return this.#internals.validity;
  }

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
    this.#defaultValue = this.value;
  }

  // Untyped PropertyValues: private @state keys ('_options', '_open') are
  // not part of `keyof this` in PropertyValues<this>.
  protected willUpdate(changed: PropertyValues): void {
    if (changed.has('value') || changed.has('required') || changed.has('_options')) {
      this._displayLabel =
        this._options.find((o) => o.value === this.value)?.label ?? '';
      this.#internals.setFormValue(this.value);
      this.#internals.ariaRequired = String(this.required);
      this.#internals.setValidity(
        { valueMissing: this.required && this.value.length === 0 },
        'Please select an option.',
        this.#trigger,
      );
    }
  }

  protected updated(changed: PropertyValues): void {
    if (changed.has('_open')) {
      this.#internals.ariaExpanded = String(this._open);
      if (this._open) this.#internals.states.add('open');
      else this.#internals.states.delete('open');
    }
  }

  get #trigger(): HTMLButtonElement | undefined {
    return this.renderRoot?.querySelector('.trigger') ?? undefined;
  }

  get #listbox(): HTMLElement | null {
    return this.renderRoot?.querySelector('.listbox') ?? null;
  }

  render() {
    return html`
      ${this.label ? html`<label part="label" id="label">${this.label}</label>` : nothing}
      <button
        part="trigger"
        class="trigger"
        type="button"
        popovertarget="listbox"
        ?disabled=${this.disabled}
        aria-labelledby=${this.label ? 'label value' : 'value'}
        aria-expanded=${this._open ? 'true' : 'false'}
        aria-controls="listbox"
        aria-activedescendant=${this._open && this._activeIndex >= 0
          ? `option-${this._activeIndex}`
          : nothing}
        @keydown=${this.#onTriggerKeydown}
      >
        <span id="value" part="value" class=${this._displayLabel ? '' : 'placeholder'}>
          ${this._displayLabel || this.placeholder}
        </span>
        <span class="chevron" aria-hidden="true"></span>
      </button>

      <div
        id="listbox"
        part="listbox"
        class="listbox"
        role="listbox"
        popover
        @toggle=${this.#onToggle}
      >
        ${this._options.map(
          (option, index) => html`
            <div
              id="option-${index}"
              part="option"
              class="option ${index === this._activeIndex ? 'active' : ''}"
              role="option"
              aria-selected=${option.value === this.value ? 'true' : 'false'}
              aria-disabled=${option.disabled ? 'true' : nothing}
              @click=${() => this.#commit(index)}
              @pointerenter=${() => (this._activeIndex = index)}
            >
              ${option.label}
            </div>
          `,
        )}
      </div>

      <div hidden><slot @slotchange=${this.#onSlotChange}></slot></div>
    `;
  }

  /* --------------------------- Behavior --------------------------- */

  #onSlotChange(event: Event): void {
    const slot = event.target as HTMLSlotElement;
    this._options = slot
      .assignedElements()
      .filter((el): el is HTMLOptionElement => el instanceof HTMLOptionElement)
      .map((el) => ({
        value: el.value,
        label: (el.textContent ?? '').trim() || el.value,
        disabled: el.disabled,
      }));
  }

  #onToggle(event: Event): void {
    const open = (event as ToggleEvent).newState === 'open';
    this._open = open;
    if (open) {
      const selected = this._options.findIndex((o) => o.value === this.value);
      this._activeIndex = selected >= 0 ? selected : this.#nextEnabled(-1, 1);
    }
  }

  #onTriggerKeydown(event: KeyboardEvent): void {
    if (this.disabled) return;
    const { key } = event;

    if (!this._open) {
      if (key === 'ArrowDown' || key === 'ArrowUp' || key === 'Enter' || key === ' ') {
        event.preventDefault();
        this.#listbox?.showPopover();
      }
      return;
    }

    switch (key) {
      case 'ArrowDown':
        event.preventDefault();
        this._activeIndex = this.#nextEnabled(this._activeIndex, 1);
        break;
      case 'ArrowUp':
        event.preventDefault();
        this._activeIndex = this.#nextEnabled(this._activeIndex, -1);
        break;
      case 'Home':
        event.preventDefault();
        this._activeIndex = this.#nextEnabled(-1, 1);
        break;
      case 'End':
        event.preventDefault();
        this._activeIndex = this.#nextEnabled(this._options.length, -1);
        break;
      case 'Enter':
      case ' ':
        event.preventDefault();
        this.#commit(this._activeIndex);
        break;
      case 'Escape':
        // Popover light dismiss also handles this; be explicit anyway.
        this.#listbox?.hidePopover();
        break;
      case 'Tab':
        this.#listbox?.hidePopover();
        break;
    }
  }

  #nextEnabled(from: number, step: 1 | -1): number {
    const n = this._options.length;
    for (let i = from + step; i >= 0 && i < n; i += step) {
      if (!this._options[i].disabled) return i;
    }
    return from >= 0 && from < n ? from : -1;
  }

  #commit(index: number): void {
    const option = this._options[index];
    if (!option || option.disabled) return;
    this.value = option.value;
    this.#listbox?.hidePopover();
    this.dispatchEvent(uiEvent('ui-change', { value: this.value }));
  }

  /* ------------------------- Form lifecycle ------------------------- */

  formResetCallback(): void {
    this.value = this.#defaultValue;
  }

  formStateRestoreCallback(state: string | File | FormData | null): void {
    if (typeof state === 'string') this.value = state;
  }

  formDisabledCallback(disabled: boolean): void {
    this.disabled = disabled;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'ui-select': UiSelect;
  }
}
