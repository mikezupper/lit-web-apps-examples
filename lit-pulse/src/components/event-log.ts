/**
 * Event log — @lit-labs/virtualizer over the full (10k+, growing) event
 * list. Only the visible rows exist in the DOM; the store's newest-first
 * order makes scroll position 0 a live tail.
 *
 * The level filter writes a signal; `filteredEvents` is a signals computed,
 * so this component (a SignalWatcher) re-renders on both filter changes and
 * feed ticks — and the virtualize directive re-materializes only the
 * on-screen slice.
 */
import { LitElement, html, css } from 'lit';
import { customElement } from 'lit/decorators.js';
import { SignalWatcher, watch } from '@lit-labs/signals';
import { virtualize } from '@lit-labs/virtualizer/virtualize.js';
import {
  eventCount,
  filteredCount,
  filteredEvents,
  levelFilter,
  setLevelFilter,
} from '../state/telemetry.js';
import type { Level, TelemetryEvent } from '../state/types.js';
import { controlStyles, cardStyles } from './shared-styles.js';

const FILTERS = ['all', 'info', 'warn', 'error'] as const;

const timeFmt = new Intl.DateTimeFormat('en-GB', {
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
  hour12: false,
});

function formatTime(ts: number): string {
  return `${timeFmt.format(ts)}.${String(ts % 1000).padStart(3, '0')}`;
}

@customElement('event-log')
export class EventLog extends SignalWatcher(LitElement) {
  static styles = [
    controlStyles,
    cardStyles,
    css`
      :host {
        display: block;
        container-type: inline-size;
      }

      header {
        display: flex;
        align-items: center;
        gap: 1rem;
        flex-wrap: wrap;
        margin-block-end: 0.75rem;
      }

      h2 {
        font-size: var(--step-1);
        font-weight: 600;
        line-height: 1.15;
      }

      .count {
        color: var(--text-muted);
        font-size: 0.8125rem;
        font-variant-numeric: tabular-nums;
      }

      fieldset {
        border: 0;
        padding: 0;
        display: flex;
        gap: 0.375rem;
        margin-inline-start: auto;
      }

      .chip {
        border: 1px solid var(--border);
        border-radius: 999px;
        padding: 0.25rem 0.75rem;
        min-block-size: 2rem;
        display: inline-flex;
        align-items: center;
        cursor: pointer;
        font-size: 0.8125rem;
        color: var(--text-muted);
        touch-action: manipulation;
      }

      .chip input {
        position: absolute;
        opacity: 0;
        pointer-events: none;
      }

      /* :has() — selected chip styling without any JS class juggling. */
      .chip:has(input:checked) {
        background: color-mix(in oklch, var(--accent) 18%, var(--surface-raised));
        border-color: var(--accent);
        color: var(--text);
      }

      .chip:has(input:focus-visible) {
        outline: 2px solid var(--accent);
        outline-offset: 2px;
      }

      .rows {
        block-size: 26rem;
        overflow: auto;
        overscroll-behavior: contain;
        scrollbar-gutter: stable;
        border-block-start: 1px solid var(--border);
        font-size: 0.8125rem;
      }

      .row {
        display: grid;
        grid-template-columns: 7.5rem 4.5rem 8.5rem 4.5rem 1fr;
        gap: 0.75rem;
        align-items: center;
        inline-size: 100%;
        padding-block: 0.3rem;
        border-block-end: 1px solid color-mix(in oklch, var(--border) 45%, transparent);
      }

      .time {
        color: var(--text-muted);
        font-family: var(--font-mono);
        font-size: 0.75rem;
        font-variant-numeric: tabular-nums;
      }

      .level {
        display: inline-flex;
        align-items: center;
        gap: 0.375rem;
      }

      /* Status hues pair a dot with the level WORD — never color alone. */
      .level::before {
        content: '';
        inline-size: 0.5rem;
        block-size: 0.5rem;
        border-radius: 50%;
        background: var(--status-good);
      }

      .level[data-level='warn']::before {
        background: var(--status-warn);
      }

      .level[data-level='error']::before {
        background: var(--status-critical);
      }

      .level[data-level='error'] {
        font-weight: 600;
      }

      .service {
        color: var(--text-muted);
      }

      .ms {
        text-align: end;
        font-variant-numeric: tabular-nums;
      }

      .msg {
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
      }

      @container (inline-size < 40rem) {
        .row {
          grid-template-columns: 7.5rem 4.5rem 1fr;
        }
        .service,
        .msg {
          display: none;
        }
      }
    `,
  ];

  #rows: TelemetryEvent[] = [];

  willUpdate() {
    // Tracked signal read: new events and filter flips both land here.
    this.#rows = filteredEvents.get() as TelemetryEvent[];
  }

  #onFilterChange(e: Event) {
    const value = (e.target as HTMLInputElement).value as Level | 'all';
    setLevelFilter(value);
  }

  #renderRow = (e: TelemetryEvent) => html`
    <div class="row" role="listitem">
      <span class="time">${formatTime(e.ts)}</span>
      <span class="level" data-level=${e.level}>${e.level}</span>
      <span class="service">${e.service}</span>
      <span class="ms">${e.latencyMs.toFixed(0)} ms</span>
      <span class="msg">${e.message}</span>
    </div>
  `;

  render() {
    const current = levelFilter.get();
    return html`
      <div class="card">
        <header>
          <h2>Event log</h2>
          <span class="count">${watch(filteredCount)} / ${watch(eventCount)} events</span>
          <fieldset aria-label="Filter by level">
            ${FILTERS.map(
              (f) => html`
                <label class="chip">
                  <input
                    type="radio"
                    name="level"
                    value=${f}
                    .checked=${current === f}
                    @change=${this.#onFilterChange}
                  />
                  ${f}
                </label>
              `,
            )}
          </fieldset>
        </header>
        <div class="rows" role="list" aria-label="Telemetry events, newest first">
          ${virtualize({
            items: this.#rows,
            keyFunction: (e: TelemetryEvent) => e.id,
            renderItem: this.#renderRow,
          })}
        </div>
      </div>
    `;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'event-log': EventLog;
  }
}
