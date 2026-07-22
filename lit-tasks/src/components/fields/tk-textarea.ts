import { html, css } from 'lit';
import { customElement, property } from 'lit/decorators.js';
import { live } from 'lit/directives/live.js';
import { FieldBase } from './field-base.js';

/**
 * Multi-line text field. Form-associated. Grows with content via
 * `field-sizing: content` (modern-css: no autosize JS).
 */
@customElement('tk-textarea')
export class TkTextarea extends FieldBase {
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
    textarea {
      inline-size: 100%;
      min-block-size: 3.5rlh;
      max-block-size: 10rlh;
      field-sizing: content;
      resize: vertical;
      padding: 0.55rem 0.7rem;
      border: 1px solid var(--border);
      border-radius: calc(var(--radius) * 0.6);
      background: var(--surface);
      color: var(--text);
    }
    textarea:focus-visible {
      outline: 2px solid var(--brand);
      outline-offset: 1px;
    }
    :host(:user-invalid) textarea {
      border-color: var(--danger);
    }
  `;

  @property({ type: Boolean }) required = false;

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
        <textarea
          .value=${live(this.value)}
          rows="3"
          ?disabled=${this.formDisabled}
          @input=${(e: InputEvent) =>
            (this.value = (e.target as HTMLTextAreaElement).value)}
        ></textarea>
      </label>
    `;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'tk-textarea': TkTextarea;
  }
}
