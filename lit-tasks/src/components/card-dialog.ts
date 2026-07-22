import { LitElement, html, css } from 'lit';
import { customElement, state, query } from 'lit/decorators.js';
import { live } from 'lit/directives/live.js';
import {
  COLUMNS,
  addCard,
  updateCard,
  type Card,
  type ColumnId,
} from '../state/board.js';
import './fields/tk-input.js';
import './fields/tk-textarea.js';
import './fields/tk-select.js';

/**
 * Create/edit form in a native `<dialog>` (showModal: top layer, focus trap,
 * Esc, ::backdrop — all free). The fields are form-associated custom
 * elements, so plain FormData + native constraint validation do all the
 * work: an empty title blocks submit with the browser's own validation UI.
 */
@customElement('card-dialog')
export class CardDialog extends LitElement {
  static styles = css`
    dialog {
      inline-size: min(26rem, calc(100dvw - 2 * var(--space)));
      padding: 0;
      border: 1px solid var(--border);
      border-radius: var(--radius);
      background: var(--surface-raised);
      color: var(--text);
      box-shadow: var(--shadow);
      opacity: 0;
      translate: 0 12px;
      transition:
        opacity 0.2s ease-out,
        translate 0.2s ease-out,
        display 0.2s allow-discrete,
        overlay 0.2s allow-discrete;
    }
    dialog[open] {
      opacity: 1;
      translate: 0 0;
      @starting-style {
        opacity: 0;
        translate: 0 12px;
      }
    }
    dialog::backdrop {
      background: oklch(20% 0.02 260 / 0.35);
      backdrop-filter: blur(4px);
    }
    form {
      display: grid;
      gap: 0.9rem;
      padding: 1.25rem;
    }
    h2 {
      font-size: 1.1rem;
      text-wrap: balance;
    }
    .form-error {
      display: none;
      margin: 0;
      font-size: 0.8rem;
      color: var(--danger);
    }
    /* :has() — surface a form-level hint only once a field is user-invalid. */
    form:has(:user-invalid) .form-error {
      display: block;
    }
    footer {
      display: flex;
      justify-content: flex-end;
      gap: 0.5rem;
      margin-block-start: 0.25rem;
    }
    button {
      min-block-size: 2.4rem;
      padding: 0 1rem;
      border: 1px solid var(--border);
      border-radius: calc(var(--radius) * 0.6);
      background: var(--surface);
      color: var(--text);
      font-weight: 600;
      cursor: pointer;
      touch-action: manipulation;
    }
    button:focus-visible {
      outline: 2px solid var(--brand);
      outline-offset: 2px;
    }
    .primary {
      border-color: transparent;
      background: var(--brand);
      color: var(--on-brand);
    }
    .primary:hover {
      background: var(--brand-hover);
    }
    @media (prefers-reduced-motion: reduce) {
      dialog {
        transition-duration: 0.01ms;
      }
    }
  `;

  @state() private _card: Card | null = null;
  @state() private _column: ColumnId = 'todo';

  @query('dialog') private _dialog!: HTMLDialogElement;
  @query('form') private _form!: HTMLFormElement;

  /** Open for editing (pass the card) or creating (card = null). */
  async open(card: Card | null, column: ColumnId = 'todo'): Promise<void> {
    this._card = card;
    this._column = card?.column ?? column;
    await this.updateComplete;
    this._dialog.showModal();
  }

  #onSubmit = (event: SubmitEvent): void => {
    event.preventDefault();
    const data = new FormData(this._form);
    const title = String(data.get('title') ?? '');
    const notes = String(data.get('notes') ?? '');
    const column = String(data.get('column') ?? this._column) as ColumnId;
    if (this._card) {
      updateCard(this._card.id, { title, notes, column });
    } else {
      addCard({ title, notes, column });
    }
    this._dialog.close('save');
  };

  #onClose = (): void => {
    // Clear user-interaction validity state so a cancelled dialog does not
    // reopen with stale red fields.
    this._form.reset();
    this._card = null;
  };

  render() {
    return html`
      <dialog @close=${this.#onClose}>
        <form @submit=${this.#onSubmit}>
          <h2>${this._card ? 'Edit card' : 'New card'}</h2>
          <tk-input
            name="title"
            label="Title"
            required
            maxlength="120"
            autofocus
            .value=${live(this._card?.title ?? '')}
          ></tk-input>
          <tk-textarea
            name="notes"
            label="Notes"
            .value=${live(this._card?.notes ?? '')}
          ></tk-textarea>
          <tk-select
            name="column"
            label="Column"
            .options=${COLUMNS.map((c) => ({ value: c.id, label: c.label }))}
            .value=${live(this._column)}
          ></tk-select>
          <p class="form-error" role="status">
            Fill in the highlighted fields to save.
          </p>
          <footer>
            <button type="button" @click=${() => this._dialog.close('cancel')}>
              Cancel
            </button>
            <button type="submit" class="primary">Save</button>
          </footer>
        </form>
      </dialog>
    `;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'card-dialog': CardDialog;
  }
}
