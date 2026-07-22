import { html, css } from 'lit';
import { customElement, property } from 'lit/decorators.js';
import { live } from 'lit/directives/live.js';
import { map } from 'lit/directives/map.js';
import { FieldBase } from './field-base.js';

export interface TkSelectOption {
  value: string;
  label: string;
}

/**
 * Select field wrapping a NATIVE `<select>` (modern-css: never a
 * div-listbox). Form-associated via ElementInternals.
 */
@customElement('tk-select')
export class TkSelect extends FieldBase {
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
    select {
      inline-size: 100%;
      padding: 0.55rem 0.7rem;
      border: 1px solid var(--border);
      border-radius: calc(var(--radius) * 0.6);
      background: var(--surface);
      color: var(--text);
    }
    select:focus-visible {
      outline: 2px solid var(--brand);
      outline-offset: 1px;
    }
  `;

  @property({ attribute: false }) options: readonly TkSelectOption[] = [];

  render() {
    return html`
      <label>
        <span class="label">${this.label}</span>
        <select
          .value=${live(this.value)}
          ?disabled=${this.formDisabled}
          @change=${(e: Event) =>
            (this.value = (e.target as HTMLSelectElement).value)}
        >
          ${map(
            this.options,
            (o) => html`<option value=${o.value} ?selected=${o.value === this.value}>${o.label}</option>`,
          )}
        </select>
      </label>
    `;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'tk-select': TkSelect;
  }
}
