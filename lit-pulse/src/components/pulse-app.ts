/**
 * App shell. A SignalWatcher, but the only signal it reads is `paused` —
 * so the shell re-renders on pause/resume and NOTHING else. All hot-path
 * updates happen below it (watch() bindings, canvas subscriptions,
 * virtualizer) without touching this component.
 */
import { LitElement, html, css } from 'lit';
import { customElement } from 'lit/decorators.js';
import { SignalWatcher } from '@lit-labs/signals';
import {
  epsHistory,
  errHistory,
  errorRatePct,
  eventsPerSec,
  p95History,
  p95LatencyMs,
  paused,
  togglePaused,
} from '../state/telemetry.js';
import { controlStyles } from './shared-styles.js';
import './kpi-tile.js';
import './latency-chart.js';
import './event-log.js';
import './service-grid.js';

@customElement('pulse-app')
export class PulseApp extends SignalWatcher(LitElement) {
  static styles = [
    controlStyles,
    css`
      :host {
        display: block;
        max-inline-size: 72rem;
        margin-inline: auto;
        padding: var(--space);
        padding-block-end: calc(3 * var(--space));
      }

      header.top {
        display: flex;
        align-items: center;
        gap: 1rem;
        flex-wrap: wrap;
        margin-block-end: var(--space);
      }

      h1 {
        font-size: var(--step-2);
        font-weight: 700;
        letter-spacing: -0.02em;
        line-height: 1.15;
        text-wrap: balance;
      }

      h1 .pulse {
        color: var(--accent);
      }

      .live {
        display: inline-flex;
        align-items: center;
        gap: 0.5rem;
        color: var(--text-muted);
        font-size: 0.8125rem;
      }

      .live::before {
        content: '';
        inline-size: 0.6rem;
        block-size: 0.6rem;
        border-radius: 50%;
        background: var(--status-good);
      }

      @media (prefers-reduced-motion: no-preference) {
        .live:not([data-paused])::before {
          animation: pulse 2s ease-out infinite;
        }

        @keyframes pulse {
          50% {
            box-shadow: 0 0 0 6px color-mix(in oklch, var(--status-good) 25%, transparent);
          }
        }
      }

      .live[data-paused] {
        color: var(--text);
      }

      .live[data-paused]::before {
        background: var(--status-warn);
      }

      .actions {
        margin-inline-start: auto;
        display: flex;
        gap: 0.5rem;
      }

      /* The dashboard responds to ITS container, not the viewport. */
      .board {
        container-type: inline-size;
        display: grid;
        gap: var(--space);
      }

      .kpis {
        display: grid;
        gap: var(--space);
        grid-template-columns: repeat(auto-fit, minmax(min(13rem, 100%), 1fr));
      }

      .split {
        display: grid;
        gap: var(--space);
      }

      @container (inline-size > 62rem) {
        .split {
          grid-template-columns: 5fr 7fr;
          align-items: start;
        }
      }

      section h2 {
        font-size: var(--step-1);
        font-weight: 600;
        margin-block-end: 0.75rem;
      }

      /* Long below-the-fold sections: skip their render cost off-screen. */
      .below-fold {
        content-visibility: auto;
        contain-intrinsic-size: auto 24rem;
        margin-block-start: calc(1.5 * var(--space));
      }

      .about {
        color: var(--text-muted);
        max-inline-size: 65ch;
        text-wrap: pretty;
        display: grid;
        gap: 0.6rem;
        font-size: 0.9375rem;
      }

      .about code {
        font-family: var(--font-mono);
        font-size: 0.85em;
        color: var(--text);
      }
    `,
  ];

  #togglePause = () => {
    togglePaused();
  };

  #toggleTheme = () => {
    const root = document.documentElement;
    const next = root.dataset.theme === 'light' ? 'dark' : 'light';
    root.dataset.theme = next;
    localStorage.setItem('lit-pulse-theme', next);
    // Canvas renderers repaint from re-resolved tokens on this event.
    window.dispatchEvent(new CustomEvent('theme-changed'));
  };

  render() {
    const isPaused = paused.get();
    return html`
      <header class="top">
        <h1><span class="pulse">lit</span>-pulse</h1>
        <span class="live" ?data-paused=${isPaused}>
          ${isPaused ? 'feed paused' : 'live'}
        </span>
        <div class="actions">
          <button @click=${this.#togglePause} aria-pressed=${isPaused}>
            ${isPaused ? 'Resume feed' : 'Pause feed'}
          </button>
          <button @click=${this.#toggleTheme} aria-label="Toggle color theme">
            Theme
          </button>
        </div>
      </header>

      <div class="board">
        <section class="kpis" aria-label="Key metrics">
          <kpi-tile
            label="Throughput (10 s window)"
            unit="evt/s"
            .metric=${eventsPerSec}
            .history=${epsHistory}
            .format=${(v: number) => v.toFixed(1)}
          ></kpi-tile>
          <kpi-tile
            label="Error rate (10 s window)"
            unit="%"
            .metric=${errorRatePct}
            .history=${errHistory}
            .format=${(v: number) => v.toFixed(1)}
          ></kpi-tile>
          <kpi-tile
            label="p95 latency (60 s window)"
            unit="ms"
            .metric=${p95LatencyMs}
            .history=${p95History}
            .format=${(v: number) => String(Math.round(v))}
          ></kpi-tile>
        </section>

        <div class="split">
          <latency-chart></latency-chart>
          <event-log></event-log>
        </div>

        <section class="below-fold" aria-label="Services">
          <h2>Services, last 60 seconds</h2>
          <service-grid></service-grid>
        </section>

        <section class="below-fold about" aria-label="About this demo">
          <h2>What this dashboard proves</h2>
          <p>
            50,000 events cap, ~20 new events a second, no framework. The KPI
            numbers above are <code>watch()</code> signal bindings: each tick
            updates three text nodes and three canvases — no component
            re-renders. The log virtualizes the full list; the chart batches
            every redraw behind <code>requestAnimationFrame</code>.
          </p>
          <p>
            Pause the feed and everything freezes, including derived rates —
            the store clock only advances when data arrives. Source:
            <code>src/state/telemetry.ts</code> is the whole store.
          </p>
        </section>
      </div>
    `;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'pulse-app': PulseApp;
  }
}
