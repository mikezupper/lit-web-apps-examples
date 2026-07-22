import { html, css } from 'lit';
import { customElement, property } from 'lit/decorators.js';
import { live } from 'lit/directives/live.js';
import { ifDefined } from 'lit/directives/if-defined.js';
import { FieldBase } from './field-base.js';

/**
 * Single-line text field. Form-associated: participates in FormData,
 * native constraint validation (`valueMissing`), form reset and autofill
 * restore — with zero form-library code.
 */
@customElement('tk-input')
export class TkInput extends FieldBase {
  static styles = css`
    :host {
      display: block;
    }
    label {
      display: grid;
      gap: 0.35rem;
    }
    .label {
      font-size: 0.8rem;
      font-weight: 600;
      color: var(--text-muted);
    }
    input {
      inline-size: 100%;
      padding: 0.55rem 0.7rem;
      border: 1px solid var(--border);
      border-radius: calc(var(--radius) * 0.6);
      background: var(--surface);
      color: var(--text);
      transition: border-color 0.15s, box-shadow 0.15s;
    }
    input:focus-visible {
      outline: 2px solid var(--brand);
      outline-offset: 1px;
    }
    :host(:user-invalid) input {
      border-color: var(--danger);
      box-shadow: 0 0 0 3px color-mix(in oklch, var(--danger) 18%, transparent);
    }
    :host(:user-invalid) .label {
      color: var(--danger);
    }
    @media (prefers-reduced-motion: reduce) {
      input {
        transition-duration: 0.01ms;
      }
    }
  `;

  @property({ type: Boolean }) required = false;
  @property({ type: Number }) maxlength = -1;

  protected override fieldValidity() {
    const missing = this.required && this.value.trim() === '';
    return {
      flags: missing ? { valueMissing: true } : {},
      message: missing ? `${this.label || 'This field'} is required.` : '',
    };
  }

  render() {
    return html`
      <label>
        <span class="label">${this.label}</span>
        <input
          .value=${live(this.value)}
          maxlength=${ifDefined(this.maxlength > 0 ? this.maxlength : undefined)}
          ?disabled=${this.formDisabled}
          autocomplete="off"
          @input=${(e: InputEvent) =>
            (this.value = (e.target as HTMLInputElement).value)}
        />
      </label>
    `;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'tk-input': TkInput;
  }
}
