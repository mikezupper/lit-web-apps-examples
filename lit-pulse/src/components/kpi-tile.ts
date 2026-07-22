/**
 * KPI stat tile — the fine-grained-signals showcase.
 *
 * The component renders ONCE. After that:
 * - the hot value updates through the `watch()` directive (per-binding DOM
 *   update; Lit never re-runs this component's render()),
 * - the sparkline redraws through a direct signal subscription batched with
 *   requestAnimationFrame — no component update cycle at all.
 *
 * Stat-tile contract (dataviz skill): label / value / trend sparkline in a
 * de-emphasized hue with the current period marked in the accent.
 */
import { LitElement, html, css, type PropertyValues } from 'lit';
import { customElement, property } from 'lit/decorators.js';
import { computed, watch, type Signal } from '@lit-labs/signals';
import { subscribe, type ReadonlySignal } from '../state/subscribe.js';
import { controlStyles, cardStyles } from './shared-styles.js';

@customElement('kpi-tile')
export class KpiTile extends LitElement {
  static styles = [
    controlStyles,
    cardStyles,
    css`
      :host {
        display: block;
        container-type: inline-size;
      }

      .card {
        display: grid;
        gap: 0.4rem;
      }

      .label {
        color: var(--text-muted);
        font-size: 0.8125rem;
        letter-spacing: 0.02em;
      }

      .value {
        font-size: var(--step-2);
        font-weight: 600;
        line-height: 1.1;
        /* Proportional figures for display numbers (tabular only in columns). */
        font-variant-numeric: normal;
      }

      .unit {
        color: var(--text-muted);
        font-size: 0.75em;
        font-weight: 400;
        margin-inline-start: 0.25rem;
      }

      canvas {
        inline-size: 100%;
        block-size: 2.5rem;
      }

      /* Narrow tile: drop the trend, keep the number readable. */
      @container (inline-size < 11rem) {
        canvas { display: none; }
      }
    `,
  ];

  @property() label = '';
  @property() unit = '';
  @property({ attribute: false }) metric?: ReadonlySignal<number>;
  @property({ attribute: false }) history?: ReadonlySignal<readonly number[]>;
  @property({ attribute: false }) format: (v: number) => string = (v) =>
    String(Math.round(v));

  #display?: Signal.Computed<string>;
  #unsubscribe?: () => void;
  #raf = 0;

  willUpdate(changed: PropertyValues<this>) {
    if (changed.has('metric') || changed.has('format')) {
      const metric = this.metric;
      this.#display = metric ? computed(() => this.format(metric.get())) : undefined;
    }
    if (changed.has('history')) this.#resubscribe();
  }

  connectedCallback() {
    super.connectedCallback();
    window.addEventListener('theme-changed', this.#scheduleDraw);
    if (this.hasUpdated) this.#resubscribe();
  }

  disconnectedCallback() {
    super.disconnectedCallback();
    window.removeEventListener('theme-changed', this.#scheduleDraw);
    this.#unsubscribe?.();
    this.#unsubscribe = undefined;
    cancelAnimationFrame(this.#raf);
    this.#raf = 0;
  }

  firstUpdated() {
    this.#scheduleDraw();
  }

  #resubscribe() {
    this.#unsubscribe?.();
    this.#unsubscribe = this.history
      ? subscribe(this.history, this.#scheduleDraw)
      : undefined;
  }

  /** Coalesce bursts of signal changes into one paint per frame. */
  #scheduleDraw = () => {
    if (this.#raf !== 0) return;
    this.#raf = requestAnimationFrame(() => {
      this.#raf = 0;
      this.#draw();
    });
  };

  #draw() {
    const canvas = this.renderRoot?.querySelector('canvas');
    if (!canvas || !this.isConnected) return;
    const data = this.history?.get() ?? [];
    const dpr = window.devicePixelRatio || 1;
    const w = canvas.clientWidth;
    const h = canvas.clientHeight;
    if (w === 0 || h === 0) return;
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);
    if (data.length < 2) return;

    const styles = getComputedStyle(this);
    const trendColor = styles.getPropertyValue('--viz-muted').trim() || '#898781';
    const accent = styles.getPropertyValue('--accent').trim() || '#3987e5';
    const ring = styles.getPropertyValue('--surface-raised').trim() || '#191f25';

    const min = Math.min(...data);
    const max = Math.max(...data);
    const span = max - min || 1;
    const padY = 5;
    const x = (i: number) => (i / (data.length - 1)) * (w - 8) + 2;
    const y = (v: number) => h - padY - ((v - min) / span) * (h - padY * 2);

    // Trend line: 2px, round caps, de-emphasis hue.
    ctx.beginPath();
    ctx.lineWidth = 2;
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    ctx.strokeStyle = trendColor;
    data.forEach((v, i) => (i === 0 ? ctx.moveTo(x(i), y(v)) : ctx.lineTo(x(i), y(v))));
    ctx.stroke();

    // Current period: accent end-dot with a 2px surface ring.
    const lastX = x(data.length - 1);
    const lastY = y(data[data.length - 1]);
    ctx.beginPath();
    ctx.fillStyle = ring;
    ctx.arc(lastX, lastY, 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.fillStyle = accent;
    ctx.arc(lastX, lastY, 4, 0, Math.PI * 2);
    ctx.fill();
  }

  render() {
    return html`
      <div class="card">
        <div class="label">${this.label}</div>
        <div class="value">
          ${this.#display ? watch(this.#display) : '—'}<span class="unit">${this.unit}</span>
        </div>
        <canvas aria-hidden="true"></canvas>
      </div>
    `;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'kpi-tile': KpiTile;
  }
  interface WindowEventMap {
    'theme-changed': CustomEvent<void>;
  }
}
