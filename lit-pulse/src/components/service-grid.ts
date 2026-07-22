/**
 * Per-service breakdown (below the fold — the section around it uses
 * content-visibility: auto) plus a native <dialog> detail panel.
 *
 * The dialog is top-layer: no portal, no focus-trap library. Its content is
 * bound to the live `serviceSummaries` computed, so an open panel keeps
 * updating while the feed runs.
 */
import { LitElement, html, css, nothing } from 'lit';
import { customElement, query, state } from 'lit/decorators.js';
import { SignalWatcher } from '@lit-labs/signals';
import { serviceSummaries } from '../state/telemetry.js';
import type { ServiceSummary } from '../state/types.js';
import { controlStyles, cardStyles } from './shared-styles.js';

type Health = 'healthy' | 'degraded' | 'failing';

function healthOf(s: ServiceSummary): Health {
  if (s.errorRate > 0.05) return 'failing';
  if (s.errorRate > 0.015) return 'degraded';
  return 'healthy';
}

const timeFmt = new Intl.DateTimeFormat('en-GB', {
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
  hour12: false,
});

@customElement('service-grid')
export class ServiceGrid extends SignalWatcher(LitElement) {
  static styles = [
    controlStyles,
    cardStyles,
    css`
      :host {
        display: block;
        container-type: inline-size;
      }

      .grid {
        display: grid;
        grid-template-columns: repeat(auto-fit, minmax(min(15rem, 100%), 1fr));
        gap: var(--space);
      }

      .card {
        display: grid;
        gap: 0.5rem;
        text-align: start;
        transition: border-color 150ms ease-out;
      }

      button.card:hover {
        border-color: var(--accent);
      }

      .name {
        font-weight: 600;
        display: flex;
        align-items: center;
        gap: 0.5rem;
      }

      .health {
        margin-inline-start: auto;
        display: inline-flex;
        align-items: center;
        gap: 0.375rem;
        font-size: 0.75rem;
        font-weight: 400;
        color: var(--text-muted);
      }

      .health::before {
        content: '';
        inline-size: 0.55rem;
        block-size: 0.55rem;
        border-radius: 50%;
        background: var(--status-good);
      }

      .health[data-health='degraded']::before {
        background: var(--status-warn);
      }

      .health[data-health='failing']::before {
        background: var(--status-critical);
      }

      dl {
        display: grid;
        grid-template-columns: repeat(3, 1fr);
        gap: 0.25rem 0.75rem;
        font-size: 0.8125rem;
      }

      dt {
        color: var(--text-muted);
        grid-row: 1;
      }

      dd {
        grid-row: 2;
        font-weight: 600;
        font-variant-numeric: tabular-nums;
      }

      dialog {
        background: var(--surface-raised);
        color: var(--text);
        border: 1px solid var(--border);
        border-radius: var(--radius);
        box-shadow: var(--shadow);
        padding: var(--space);
        inline-size: min(34rem, calc(100% - 2 * var(--space)));
        max-block-size: min(80dvh, 40rem);
      }

      dialog::backdrop {
        background: oklch(0.1 0.01 250 / 0.55);
        backdrop-filter: blur(4px);
      }

      @media (prefers-reduced-motion: no-preference) {
        dialog[open] {
          animation: pop-in 180ms ease-out;
        }

        @keyframes pop-in {
          from {
            opacity: 0;
            transform: translateY(0.5rem);
          }
        }
      }

      dialog h3 {
        display: flex;
        align-items: center;
        gap: 0.75rem;
        font-size: var(--step-1);
        margin-block-end: 0.75rem;
      }

      dialog .close {
        margin-inline-start: auto;
      }

      .errors {
        margin-block-start: 1rem;
        border-block-start: 1px solid var(--border);
        padding-block-start: 0.75rem;
        display: grid;
        gap: 0.4rem;
        font-size: 0.8125rem;
      }

      .errors h4 {
        color: var(--text-muted);
        font-weight: 600;
        font-size: 0.8125rem;
      }

      .err {
        display: grid;
        grid-template-columns: 5.5rem 1fr auto;
        gap: 0.75rem;
      }

      .err time {
        color: var(--text-muted);
        font-family: var(--font-mono);
        font-size: 0.75rem;
      }

      .err .ms {
        font-variant-numeric: tabular-nums;
        color: var(--text-muted);
      }

      .none {
        color: var(--text-muted);
      }
    `,
  ];

  @state() private _selected: string | null = null;

  @query('dialog') private _dialog?: HTMLDialogElement;

  #summaries: readonly ServiceSummary[] = [];

  willUpdate() {
    this.#summaries = serviceSummaries.get();
  }

  #open(service: string) {
    this._selected = service;
    // The dialog element is already rendered; showModal after state settles.
    this.updateComplete.then(() => this._dialog?.showModal());
  }

  #onClose = () => {
    this._selected = null;
  };

  #card(s: ServiceSummary) {
    const health = healthOf(s);
    return html`
      <button class="card" @click=${() => this.#open(s.service)}>
        <span class="name">
          ${s.service}
          <span class="health" data-health=${health}>${health}</span>
        </span>
        <dl>
          <dt>events / min</dt>
          <dd>${s.count.toLocaleString('en-US')}</dd>
          <dt>errors</dt>
          <dd>${(s.errorRate * 100).toFixed(1)}%</dd>
          <dt>p95</dt>
          <dd>${Math.round(s.p95)} ms</dd>
        </dl>
      </button>
    `;
  }

  #detail() {
    const s = this.#summaries.find((x) => x.service === this._selected);
    if (!s) return nothing;
    const health = healthOf(s);
    return html`
      <h3>
        ${s.service}
        <span class="health" data-health=${health}>${health}</span>
        <button class="close" @click=${() => this._dialog?.close()}>Close</button>
      </h3>
      <dl>
        <dt>events / min</dt>
        <dd>${s.count.toLocaleString('en-US')}</dd>
        <dt>error rate</dt>
        <dd>${(s.errorRate * 100).toFixed(1)}%</dd>
        <dt>p50 / p95 / p99</dt>
        <dd>${Math.round(s.p50)} / ${Math.round(s.p95)} / ${Math.round(s.p99)} ms</dd>
      </dl>
      <div class="errors">
        <h4>Recent errors (last minute)</h4>
        ${s.recentErrors.length === 0
          ? html`<span class="none">None — all quiet.</span>`
          : s.recentErrors.map(
              (e) => html`
                <span class="err">
                  <time>${timeFmt.format(e.ts)}</time>
                  <span>${e.message}</span>
                  <span class="ms">${e.latencyMs.toFixed(0)} ms</span>
                </span>
              `,
            )}
      </div>
    `;
  }

  render() {
    return html`
      <div class="grid">${this.#summaries.map((s) => this.#card(s))}</div>
      <dialog closedby="any" @close=${this.#onClose} aria-label="Service detail">
        ${this.#detail()}
      </dialog>
    `;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'service-grid': ServiceGrid;
  }
}
