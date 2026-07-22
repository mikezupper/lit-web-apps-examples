import { LitElement, html, css, nothing } from 'lit';
import { customElement, property, query } from 'lit/decorators.js';
import { COLUMNS, type Card } from '../state/board.js';
import {
  cardMoveEvent,
  cardEditEvent,
  cardDeleteEvent,
  type MoveDirection,
} from '../events.js';

/**
 * A single kanban card.
 *
 * - Context menu = native Popover API (`popovertarget`) — top layer, light
 *   dismiss, Esc handling, zero portal code.
 * - Keyboard: focus the card, Arrow keys move it between/within columns,
 *   Enter edits, Delete removes. Visible ◀/▶ buttons mirror left/right.
 * - The grip is the touch drag handle (`touch-action: none` only there, so
 *   the page still scrolls when touching the card body).
 */
@customElement('task-card')
export class TaskCard extends LitElement {
  static styles = css`
    :host {
      display: block;
      border-radius: var(--radius);
    }
    :host(:focus-visible) {
      outline: 2px solid var(--brand);
      outline-offset: 2px;
    }
    article {
      position: relative;
      display: grid;
      grid-template-columns: auto 1fr auto;
      column-gap: 0.5rem;
      padding: 0.7rem 0.75rem;
      background: var(--surface-raised);
      border: 1px solid var(--border);
      border-radius: var(--radius);
      box-shadow: var(--shadow-sm);
      transition: box-shadow 0.15s, translate 0.15s;
    }
    @media (hover: hover) and (pointer: fine) {
      article:hover {
        box-shadow: var(--shadow);
        translate: 0 -1px;
      }
    }
    .grip {
      grid-row: 1 / span 3;
      align-self: start;
      padding-block: 0.1rem;
      color: var(--text-faint);
      font-size: 0.9rem;
      letter-spacing: -0.1em;
      cursor: grab;
      touch-action: none;
      user-select: none;
    }
    h3 {
      font-size: 0.95rem;
      font-weight: 600;
      line-height: 1.3;
      text-wrap: balance;
      align-self: center;
    }
    .notes {
      grid-column: 2 / span 2;
      margin-block-start: 0.3rem;
      font-size: 0.82rem;
      line-height: 1.45;
      color: var(--text-muted);
      text-wrap: pretty;
    }
    footer {
      grid-column: 2 / span 2;
      display: flex;
      align-items: center;
      gap: 0.25rem;
      margin-block-start: 0.55rem;
    }
    button {
      display: grid;
      place-items: center;
      min-inline-size: 1.75rem;
      min-block-size: 1.75rem;
      padding: 0;
      border: none;
      border-radius: calc(var(--radius) * 0.5);
      background: transparent;
      color: var(--text-muted);
      font-size: 0.75rem;
      cursor: pointer;
      touch-action: manipulation;
      transition: background-color 0.15s, color 0.15s;
    }
    button:hover:not(:disabled) {
      background: color-mix(in oklch, var(--text) 8%, transparent);
      color: var(--text);
    }
    button:focus-visible {
      outline: 2px solid var(--brand);
      outline-offset: 1px;
    }
    button:disabled {
      opacity: 0.35;
      cursor: default;
    }
    .menu-btn {
      grid-row: 1;
      grid-column: 3;
      font-size: 1rem;
    }
    .spacer {
      margin-inline-start: auto;
      font-size: 0.7rem;
      color: var(--text-faint);
      user-select: none;
    }

    /* Context menu — native popover in the top layer, anchored to its
       invoker (popovertarget gives an implicit anchor). */
    .menu {
      position-area: block-end span-inline-start;
      position-try-fallbacks: flip-block;
      margin: 0.25rem 0 0;
      min-inline-size: 9rem;
      padding: 0.3rem;
      border: 1px solid var(--border);
      border-radius: calc(var(--radius) * 0.75);
      background: var(--surface-raised);
      box-shadow: var(--shadow);
      opacity: 0;
      translate: 0 -4px;
      transition:
        opacity 0.15s ease-out,
        translate 0.15s ease-out,
        display 0.15s allow-discrete,
        overlay 0.15s allow-discrete;
    }
    .menu:popover-open {
      opacity: 1;
      translate: 0 0;
      @starting-style {
        opacity: 0;
        translate: 0 -4px;
      }
    }
    .menu button {
      display: block;
      inline-size: 100%;
      padding: 0.45rem 0.6rem;
      font-size: 0.85rem;
      text-align: start;
      color: var(--text);
    }
    .menu .danger {
      color: var(--danger);
    }
    .menu .danger:hover {
      background: color-mix(in oklch, var(--danger) 12%, transparent);
      color: var(--danger);
    }
    @media (prefers-reduced-motion: reduce) {
      article,
      .menu,
      button {
        transition-duration: 0.01ms;
      }
    }
  `;

  @property({ attribute: false }) card?: Card;

  @query('#menu') private _menu?: HTMLElement;

  constructor() {
    super();
    this.addEventListener('keydown', this.#onKeyDown);
  }

  #onKeyDown = (event: KeyboardEvent): void => {
    // Only act when the card host itself is focused — not its inner buttons.
    if (event.composedPath()[0] !== this || !this.card) return;
    const directions: Record<string, MoveDirection> = {
      ArrowLeft: 'left',
      ArrowRight: 'right',
      ArrowUp: 'up',
      ArrowDown: 'down',
    };
    const direction = directions[event.key];
    if (direction) {
      event.preventDefault();
      this.dispatchEvent(cardMoveEvent({ id: this.card.id, direction }));
    } else if (event.key === 'Enter') {
      event.preventDefault();
      this.dispatchEvent(cardEditEvent({ id: this.card.id }));
    } else if (event.key === 'Delete') {
      event.preventDefault();
      this.dispatchEvent(cardDeleteEvent({ id: this.card.id }));
    }
  };

  #move(direction: MoveDirection): void {
    if (this.card) this.dispatchEvent(cardMoveEvent({ id: this.card.id, direction }));
  }

  #menuAction(dispatch: () => void): void {
    this._menu?.hidePopover();
    dispatch();
  }

  render() {
    const card = this.card;
    if (!card) return nothing;
    const columnIndex = COLUMNS.findIndex((c) => c.id === card.column);
    const prev = COLUMNS[columnIndex - 1];
    const next = COLUMNS[columnIndex + 1];
    return html`
      <article>
        <span class="grip" aria-hidden="true">⠿</span>
        <h3>${card.title}</h3>
        <button
          class="menu-btn"
          popovertarget="menu"
          aria-label="Actions for ${card.title}"
        >⋯</button>
        <div id="menu" popover class="menu">
          <button @click=${() => this.#menuAction(() =>
            this.dispatchEvent(cardEditEvent({ id: card.id })))}>Edit…</button>
          <button class="danger" @click=${() => this.#menuAction(() =>
            this.dispatchEvent(cardDeleteEvent({ id: card.id })))}>Delete</button>
        </div>
        ${card.notes ? html`<p class="notes">${card.notes}</p>` : nothing}
        <footer>
          <button
            ?disabled=${!prev}
            aria-label=${prev ? `Move to ${prev.label}` : 'Move left'}
            @click=${() => this.#move('left')}
          >◀</button>
          <button
            ?disabled=${!next}
            aria-label=${next ? `Move to ${next.label}` : 'Move right'}
            @click=${() => this.#move('right')}
          >▶</button>
          <span class="spacer" aria-hidden="true">focus + arrows</span>
        </footer>
      </article>
    `;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'task-card': TaskCard;
  }
}
