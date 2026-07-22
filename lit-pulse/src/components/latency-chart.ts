/**
 * Latency chart — p50/p95 per-second buckets over the trailing 60s,
 * drawn on <canvas>.
 *
 * - Host is a SignalWatcher: `chartBuckets` read in willUpdate() re-runs the
 *   (trivial) update on each data tick.
 * - Painting is BATCHED: updated() only schedules a redraw; one
 *   requestAnimationFrame paints per frame no matter how many ticks or
 *   pointer moves landed — never a paint per event.
 * - Sizing comes from ResizeController (@lit-labs/observers): host resize →
 *   update cycle → redraw at the new geometry (backing store scaled by DPR).
 * - Colors are read from registered CSS custom properties at draw time, so
 *   one code path serves both themes; a window 'theme-changed' event forces
 *   a repaint when the toggle flips while the feed is paused.
 */
import { LitElement, html, css, nothing } from 'lit';
import { customElement, state } from 'lit/decorators.js';
import { styleMap } from 'lit/directives/style-map.js';
import { SignalWatcher } from '@lit-labs/signals';
import { ResizeController } from '@lit-labs/observers/resize-controller.js';
import { chartBuckets, clock, CHART_BUCKET_COUNT } from '../state/telemetry.js';
import type { LatencyBucket } from '../state/types.js';
import { controlStyles, cardStyles } from './shared-styles.js';

const PAD = { top: 12, right: 14, bottom: 24, left: 48 };

/** Round up to a clean 1/2/5 x 10^k axis maximum. */
function niceCeil(v: number): number {
  if (v <= 10) return 10;
  const mag = 10 ** Math.floor(Math.log10(v));
  for (const m of [1, 2, 5, 10]) {
    if (m * mag >= v) return m * mag;
  }
  return 10 * mag;
}

@customElement('latency-chart')
export class LatencyChart extends SignalWatcher(LitElement) {
  static styles = [
    controlStyles,
    cardStyles,
    css`
      :host {
        display: block;
      }

      header {
        display: flex;
        align-items: baseline;
        gap: 1rem;
        flex-wrap: wrap;
        margin-block-end: 0.75rem;
      }

      h2 {
        font-size: var(--step-1);
        font-weight: 600;
        line-height: 1.15;
      }

      .legend {
        display: flex;
        gap: 1rem;
        margin-inline-start: auto;
        color: var(--text-muted);
        font-size: 0.8125rem;
      }

      .key {
        display: inline-flex;
        align-items: center;
        gap: 0.4rem;
      }

      .key i {
        inline-size: 14px;
        block-size: 3px;
        border-radius: 2px;
        background: var(--c);
      }

      .plot {
        position: relative;
      }

      canvas {
        inline-size: 100%;
        block-size: 240px;
        touch-action: none;
      }

      .tooltip {
        position: absolute;
        inset-block-start: 0;
        pointer-events: none;
        background: var(--surface-raised);
        border: 1px solid var(--border);
        border-radius: 0.5rem;
        box-shadow: var(--shadow);
        padding: 0.4rem 0.6rem;
        font-size: 0.8125rem;
        white-space: nowrap;
        display: grid;
        gap: 0.1rem;
      }

      .tooltip .when {
        color: var(--text-muted);
      }

      .tooltip .row {
        display: flex;
        align-items: center;
        gap: 0.4rem;
      }

      .tooltip .row i {
        inline-size: 10px;
        block-size: 3px;
        border-radius: 2px;
        background: var(--c);
      }

      .tooltip .row b {
        font-weight: 600;
        font-variant-numeric: tabular-nums;
        margin-inline-start: auto;
      }
    `,
  ];

  // Re-render (and thus redraw) when the host box changes size.
  #resize = new ResizeController(this, {
    callback: (entries) => entries.at(-1)?.contentRect.width ?? 0,
  });

  @state() private _hover: number | null = null;

  #buckets: readonly LatencyBucket[] = [];
  #now = 0;
  #raf = 0;

  willUpdate() {
    // Signal reads are tracked by SignalWatcher: each feed tick lands here.
    this.#buckets = chartBuckets.get();
    this.#now = clock.get();
  }

  updated() {
    this.#scheduleDraw();
  }

  connectedCallback() {
    super.connectedCallback();
    window.addEventListener('theme-changed', this.#scheduleDraw);
  }

  disconnectedCallback() {
    super.disconnectedCallback();
    window.removeEventListener('theme-changed', this.#scheduleDraw);
    cancelAnimationFrame(this.#raf);
    this.#raf = 0;
  }

  #scheduleDraw = () => {
    if (this.#raf !== 0) return;
    this.#raf = requestAnimationFrame(() => {
      this.#raf = 0;
      this.#draw();
    });
  };

  #onPointerMove = (e: PointerEvent) => {
    const canvas = e.currentTarget as HTMLCanvasElement;
    const rect = canvas.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const plotW = rect.width - PAD.left - PAD.right;
    const i = Math.round(((x - PAD.left) / plotW) * (CHART_BUCKET_COUNT - 1));
    const clamped = Math.max(0, Math.min(CHART_BUCKET_COUNT - 1, i));
    if (clamped !== this._hover) this._hover = clamped;
  };

  #onPointerLeave = () => {
    this._hover = null;
  };

  #draw() {
    const canvas = this.renderRoot?.querySelector('canvas');
    if (!canvas || !this.isConnected) return;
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

    const styles = getComputedStyle(this);
    const token = (name: string, fallback: string) =>
      styles.getPropertyValue(name).trim() || fallback;
    const colors = {
      p50: token('--series-1', '#3987e5'),
      p95: token('--series-2', '#d95926'),
      grid: token('--viz-grid', '#262d34'),
      axis: token('--viz-axis', '#3a424b'),
      muted: token('--viz-muted', '#898781'),
      ring: token('--surface-raised', '#191f25'),
    };

    const buckets = this.#buckets;
    const n = buckets.length;
    if (n === 0) return;
    const plotW = w - PAD.left - PAD.right;
    const plotH = h - PAD.top - PAD.bottom;
    const maxVal = niceCeil(
      buckets.reduce((m, b) => Math.max(m, b.p95 ?? 0, b.p50 ?? 0), 0),
    );
    const x = (i: number) => PAD.left + (i / (n - 1)) * plotW;
    const y = (v: number) => PAD.top + plotH - (v / maxVal) * plotH;

    ctx.font = '11px system-ui, sans-serif';

    // Gridlines + y ticks (hairline, recessive; ticks tabular-ish).
    const divisions = 4;
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';
    for (let d = 0; d <= divisions; d++) {
      const v = (maxVal / divisions) * d;
      const gy = y(v) + 0.5;
      ctx.strokeStyle = d === 0 ? colors.axis : colors.grid;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(PAD.left, gy);
      ctx.lineTo(w - PAD.right, gy);
      ctx.stroke();
      ctx.fillStyle = colors.muted;
      ctx.fillText(v.toLocaleString('en-US'), PAD.left - 8, gy);
    }
    // Axis unit label.
    ctx.textAlign = 'left';
    ctx.fillText('ms', 4, PAD.top);

    // X ticks: seconds-ago labels.
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    for (let i = 0; i < n; i += 15) {
      ctx.fillStyle = colors.muted;
      ctx.fillText(`-${n - i} s`, x(i), h - PAD.bottom + 8);
    }
    ctx.textAlign = 'right';
    ctx.fillText('now', x(n - 1), h - PAD.bottom + 8);

    // Crosshair under the data marks.
    if (this._hover !== null) {
      const hx = x(this._hover) + 0.5;
      ctx.strokeStyle = colors.axis;
      ctx.beginPath();
      ctx.moveTo(hx, PAD.top);
      ctx.lineTo(hx, PAD.top + plotH);
      ctx.stroke();
    }

    // Series lines: 2px, round joins, gaps where a bucket is empty.
    const drawSeries = (key: 'p50' | 'p95', color: string) => {
      ctx.beginPath();
      ctx.lineWidth = 2;
      ctx.lineJoin = 'round';
      ctx.lineCap = 'round';
      ctx.strokeStyle = color;
      let pen = false;
      buckets.forEach((b, i) => {
        const v = b[key];
        if (v === null) {
          pen = false;
          return;
        }
        if (pen) ctx.lineTo(x(i), y(v));
        else ctx.moveTo(x(i), y(v));
        pen = true;
      });
      ctx.stroke();

      // End marker (r=4) with a 2px surface ring; hover markers likewise.
      const dot = (i: number, v: number) => {
        ctx.beginPath();
        ctx.fillStyle = colors.ring;
        ctx.arc(x(i), y(v), 6, 0, Math.PI * 2);
        ctx.fill();
        ctx.beginPath();
        ctx.fillStyle = color;
        ctx.arc(x(i), y(v), 4, 0, Math.PI * 2);
        ctx.fill();
      };
      for (let i = n - 1; i >= 0; i--) {
        const v = buckets[i][key];
        if (v !== null) {
          dot(i, v);
          break;
        }
      }
      if (this._hover !== null) {
        const hv = buckets[this._hover][key];
        if (hv !== null) dot(this._hover, hv);
      }
    };
    drawSeries('p50', colors.p50);
    drawSeries('p95', colors.p95);
  }

  #tooltip() {
    const i = this._hover;
    if (i === null) return nothing;
    const b = this.#buckets[i];
    if (!b || b.count === 0) return nothing;
    const secondsAgo = Math.max(0, Math.round((this.#now - b.t) / 1000));
    const w = this.renderRoot.querySelector('canvas')?.clientWidth ?? 300;
    const plotW = w - PAD.left - PAD.right;
    const px = PAD.left + (i / (CHART_BUCKET_COUNT - 1)) * plotW;
    const flip = px > w - 150;
    const style = {
      insetInlineStart: flip ? `${px - 148}px` : `${px + 12}px`,
    };
    return html`
      <div class="tooltip" style=${styleMap(style)}>
        <span class="when">${secondsAgo === 0 ? 'now' : `${secondsAgo} s ago`} · ${b.count} events</span>
        <span class="row" style="--c: var(--series-1)"><i></i>p50 <b>${b.p50} ms</b></span>
        <span class="row" style="--c: var(--series-2)"><i></i>p95 <b>${b.p95} ms</b></span>
      </div>
    `;
  }

  render() {
    return html`
      <div class="card">
        <header>
          <h2 id="chart-title">Latency, last 60 seconds</h2>
          <div class="legend" aria-hidden="true">
            <span class="key" style="--c: var(--series-1)"><i></i>p50</span>
            <span class="key" style="--c: var(--series-2)"><i></i>p95</span>
          </div>
        </header>
        <div class="plot">
          <canvas
            role="img"
            aria-labelledby="chart-title"
            aria-description="Line chart of p50 and p95 request latency in milliseconds per second over the last minute. The event log below carries the underlying data."
            @pointermove=${this.#onPointerMove}
            @pointerleave=${this.#onPointerLeave}
          ></canvas>
          ${this.#tooltip()}
        </div>
      </div>
    `;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'latency-chart': LatencyChart;
  }
}
