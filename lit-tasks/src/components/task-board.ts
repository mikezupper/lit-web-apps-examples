import { LitElement, html, css, nothing } from 'lit';
import { customElement, state, query } from 'lit/decorators.js';
import { repeat } from 'lit/directives/repeat.js';
import { classMap } from 'lit/directives/class-map.js';
import { styleMap } from 'lit/directives/style-map.js';
import { SignalWatcher } from '@lit-labs/signals';
import { animate, fadeIn, fadeOut, AnimateController } from '@lit-labs/motion';
import {
  COLUMNS,
  cards,
  cardsByColumn,
  cardCount,
  moveCard,
  deleteCard,
  indexInColumn,
  type Card,
  type ColumnId,
} from '../state/board.js';
import { DragController } from '../controllers/drag-controller.js';
import type { CardMoveDetail, CardActionDetail } from '../events.js';
import type { CardDialog } from './card-dialog.js';
import './task-card.js';
import './card-dialog.js';

interface DragData {
  id: string;
}

interface DropTarget {
  column: ColumnId;
  /** Insertion index counted over the rendered list (dragged card included). */
  index: number;
}

/**
 * The board. Consumes the signals store via the SignalWatcher mixin,
 * renders keyed lists with repeat(), and FLIP-animates every card move —
 * including cross-column moves via animate()'s id/inId "magic move" —
 * with @lit-labs/motion. Drag & drop is a reusable pointer-event
 * reactive controller; keyboard and buttons drive the same store actions.
 */
@customElement('task-board')
export class TaskBoard extends SignalWatcher(LitElement) {
  static styles = css`
    :host {
      display: block;
      container-type: inline-size;
      padding: var(--space);
      max-inline-size: 72rem;
      margin-inline: auto;
    }
    .bar {
      display: flex;
      align-items: baseline;
      gap: 0.75rem;
      margin-block-end: var(--space);
    }
    h1 {
      font-size: var(--step-2);
      letter-spacing: -0.02em;
    }
    .bar .count {
      color: var(--text-muted);
      font-size: 0.85rem;
    }
    .board {
      display: grid;
      grid-template-columns: repeat(3, minmax(0, 1fr));
      gap: var(--space);
      align-items: start;
    }
    /* The board answers to its container, not the viewport. */
    @container (inline-size < 46rem) {
      .board {
        grid-template-columns: 1fr;
      }
    }
    .board.dragging {
      cursor: grabbing;
    }
    .column {
      display: grid;
      gap: 0.6rem;
      padding: 0.75rem;
      border: 1px solid var(--border);
      border-radius: calc(var(--radius) * 1.25);
      background: var(--surface-sunken);
      transition: border-color 0.15s, background-color 0.15s;
    }
    .column.over {
      border-color: var(--brand);
      background: color-mix(in oklch, var(--brand) 6%, var(--surface-sunken));
    }
    .column > header {
      display: flex;
      align-items: center;
      gap: 0.5rem;
    }
    h2 {
      font-size: 0.85rem;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.06em;
      color: var(--text-muted);
    }
    .column .count {
      display: grid;
      place-items: center;
      min-inline-size: 1.4rem;
      block-size: 1.4rem;
      padding-inline: 0.3rem;
      border-radius: 1rem;
      background: color-mix(in oklch, var(--text) 9%, transparent);
      font-size: 0.72rem;
      font-weight: 600;
      color: var(--text-muted);
    }
    .add {
      display: grid;
      place-items: center;
      margin-inline-start: auto;
      min-inline-size: 1.75rem;
      min-block-size: 1.75rem;
      border: none;
      border-radius: calc(var(--radius) * 0.5);
      background: transparent;
      color: var(--text-muted);
      font-size: 1.1rem;
      line-height: 1;
      cursor: pointer;
      touch-action: manipulation;
    }
    .add:hover {
      background: color-mix(in oklch, var(--text) 8%, transparent);
      color: var(--text);
    }
    .add:focus-visible {
      outline: 2px solid var(--brand);
      outline-offset: 1px;
    }
    ul {
      --gap: 0.6rem;
      display: flex;
      flex-direction: column;
      gap: var(--gap);
      min-block-size: 3rem;
      list-style: none;
    }
    /* Empty-column hint, pure CSS via :has(). */
    ul:not(:has(li))::after {
      content: 'No cards yet';
      display: grid;
      place-items: center;
      min-block-size: 3rem;
      border: 1px dashed var(--border);
      border-radius: var(--radius);
      color: var(--text-faint);
      font-size: 0.8rem;
    }
    li {
      position: relative;
      user-select: none;
      -webkit-user-select: none;
    }
    li.is-dragging {
      opacity: 0.4;
    }
    /* Insertion indicator: a line, not a layout shift — keeps hit-testing
       stable under the pointer. */
    li.drop-before::before {
      content: '';
      position: absolute;
      inset-inline: 0.25rem;
      inset-block-start: calc(-0.5 * var(--gap) - 1.5px);
      block-size: 3px;
      border-radius: 2px;
      background: var(--brand);
    }
    .column.drop-end ul::after {
      content: '';
      display: block;
      block-size: 3px;
      margin-inline: 0.25rem;
      border-radius: 2px;
      background: var(--brand);
    }
    .ghost {
      position: fixed;
      inset-block-start: 0;
      inset-inline-start: 0;
      z-index: 10;
      padding: 0.7rem 0.75rem;
      border: 1px solid var(--brand);
      border-radius: var(--radius);
      background: var(--surface-raised);
      box-shadow: var(--shadow);
      font-size: 0.95rem;
      font-weight: 600;
      pointer-events: none;
      rotate: 2deg;
      opacity: 0.95;
    }
    .visually-hidden {
      position: absolute;
      inline-size: 1px;
      block-size: 1px;
      overflow: hidden;
      clip-path: inset(50%);
      white-space: nowrap;
    }
  `;

  #reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;

  // Coordinates every animate() directive in this host (shared defaults,
  // global disable for reduced motion). Held for its side effects.
  protected animations = new AnimateController(this, {
    defaultOptions: {
      keyframeOptions: { duration: 230, easing: 'ease-in-out' },
    },
    disabled: this.#reducedMotion,
  });

  #drag = new DragController<DragData, DropTarget>(this, {
    hitTest: (x, y) => this.#hitTest(x, y),
    onDrop: (data, target) => this.#drop(data, target),
  });

  @state() private _announcement = '';

  @query('card-dialog') private _dialog!: CardDialog;

  #hitTest(x: number, y: number): DropTarget | null {
    const root = this.shadowRoot;
    if (!root) return null;
    for (const el of root.elementsFromPoint(x, y)) {
      if (!(el instanceof HTMLElement)) continue;
      const section = el.closest<HTMLElement>('section[data-column]');
      if (!section) continue;
      const column = section.dataset.column as ColumnId;
      const item = el.closest<HTMLElement>('li[data-index]');
      if (item) {
        const index = Number(item.dataset.index);
        const rect = item.getBoundingClientRect();
        const after = y > rect.top + rect.height / 2;
        return { column, index: index + (after ? 1 : 0) };
      }
      return { column, index: (cardsByColumn.get().get(column) ?? []).length };
    }
    return null;
  }

  #drop(data: DragData, target: DropTarget): void {
    const card = cards.get().find((c) => c.id === data.id);
    if (!card) return;
    // Hit-test indexes count the dragged card itself; moveCard() expects the
    // index after removal.
    let index = target.index;
    const from = indexInColumn(data.id);
    if (target.column === card.column && from !== -1 && from < index) index -= 1;
    if (target.column === card.column && index === from) return;
    moveCard(data.id, target.column, index);
    this.#announce(card.id, card.title, target.column);
  }

  #onCardMove = (event: CustomEvent<CardMoveDetail>): void => {
    const { id, direction } = event.detail;
    const card = cards.get().find((c) => c.id === id);
    if (!card) return;
    const from = indexInColumn(id);
    const columnIndex = COLUMNS.findIndex((c) => c.id === card.column);

    if (direction === 'left' || direction === 'right') {
      const next = COLUMNS[columnIndex + (direction === 'right' ? 1 : -1)];
      if (!next) return;
      moveCard(id, next.id, from);
      this.#announce(id, card.title, next.id);
    } else {
      const size = (cardsByColumn.get().get(card.column) ?? []).length;
      const index = from + (direction === 'down' ? 1 : -1);
      if (index < 0 || index >= size) return;
      moveCard(id, card.column, index);
      this.#announce(id, card.title, card.column);
    }
    void this.#refocusCard(id);
  };

  #onCardEdit = (event: CustomEvent<CardActionDetail>): void => {
    const card = cards.get().find((c) => c.id === event.detail.id);
    if (card) void this._dialog.open(card);
  };

  #onCardDelete = (event: CustomEvent<CardActionDetail>): void => {
    const card = cards.get().find((c) => c.id === event.detail.id);
    if (!card) return;
    deleteCard(card.id);
    this._announcement = `Deleted "${card.title}".`;
  };

  #announce(id: string, title: string, column: ColumnId): void {
    const label = COLUMNS.find((c) => c.id === column)?.label ?? column;
    const position = indexInColumn(id);
    const size = (cardsByColumn.get().get(column) ?? []).length;
    this._announcement =
      position === -1
        ? `Moved "${title}" to ${label}.`
        : `Moved "${title}" to ${label}, position ${position + 1} of ${size}.`;
  }

  async #refocusCard(id: string): Promise<void> {
    // A cross-column move recreates the <task-card>; restore keyboard focus.
    await this.updateComplete;
    this.shadowRoot
      ?.querySelector<HTMLElement>(`li[data-card-id="${CSS.escape(id)}"] > task-card`)
      ?.focus();
  }

  #renderCard(card: Card, index: number, dropIndex: number, dragId?: string) {
    return html`
      <li
        data-card-id=${card.id}
        data-index=${index}
        class=${classMap({
          'drop-before': dropIndex === index,
          'is-dragging': dragId === card.id,
        })}
        ${animate({
          id: card.id,
          inId: card.id,
          skipInitial: true,
          in: fadeIn,
          out: fadeOut,
        })}
      >
        <task-card
          .card=${card}
          tabindex="0"
          @pointerdown=${(e: PointerEvent) => this.#drag.start(e, { id: card.id })}
        ></task-card>
      </li>
    `;
  }

  render() {
    const byColumn = cardsByColumn.get();
    const session = this.#drag.session;
    const dragId = session?.data.id;
    const draggedCard = dragId ? cards.get().find((c) => c.id === dragId) : undefined;
    return html`
      <header class="bar">
        <h1>lit-tasks</h1>
        <p class="count">${cardCount.get()} cards · drag, arrow keys, or ◀ ▶</p>
      </header>
      <div
        class=${classMap({ board: true, dragging: session !== null })}
        @card-move=${this.#onCardMove}
        @card-edit=${this.#onCardEdit}
        @card-delete=${this.#onCardDelete}
      >
        ${COLUMNS.map((column) => {
          const list = byColumn.get(column.id) ?? [];
          const target = session?.target;
          const dropIndex = target?.column === column.id ? target.index : -1;
          return html`
            <section
              class=${classMap({
                column: true,
                over: dropIndex !== -1,
                'drop-end': dropIndex >= list.length && dropIndex !== -1,
              })}
              data-column=${column.id}
            >
              <header>
                <h2 id="heading-${column.id}">${column.label}</h2>
                <span class="count" aria-hidden="true">${list.length}</span>
                <button
                  class="add"
                  aria-label="Add card to ${column.label}"
                  @click=${() => void this._dialog.open(null, column.id)}
                >+</button>
              </header>
              <ul role="list" aria-labelledby="heading-${column.id}">
                ${repeat(
                  list,
                  (c) => c.id,
                  (c, i) => this.#renderCard(c, i, dropIndex, dragId),
                )}
              </ul>
            </section>
          `;
        })}
      </div>
      ${session && draggedCard
        ? html`
            <div
              class="ghost"
              aria-hidden="true"
              style=${styleMap({
                translate: `${session.x - session.grabX}px ${session.y - session.grabY}px`,
                inlineSize: `${session.width}px`,
              })}
            >${draggedCard.title}</div>
          `
        : nothing}
      <card-dialog></card-dialog>
      <p class="visually-hidden" role="status">${this._announcement}</p>
    `;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'task-board': TaskBoard;
  }
}
