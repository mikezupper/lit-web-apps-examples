import { LitElement, html, css } from 'lit';
import { customElement, property } from 'lit/decorators.js';
import { styleMap } from 'lit/directives/style-map.js';
import type { ProductDetail } from '../services/product-api.js';
import { formatPrice } from '../lib/format.js';

/**
 * SSR page: rendered per request by the Hono server (stock/fetchedAt vary).
 * The page itself is static markup; the interactive <add-to-cart> island is
 * SLOTTED from the route template so it lives in document light DOM.
 * The hero figure shares a view-transition-name with the grid card → the
 * tile morphs across the MPA navigation in supporting browsers.
 */
@customElement('product-page')
export class ProductPage extends LitElement {
  static styles = css`
    :host {
      display: block;
      container-type: inline-size;
    }
    article {
      max-inline-size: 62rem;
      margin-inline: auto;
      padding: 2rem 1rem;
      display: grid;
      gap: 2rem;
    }
    @container (inline-size > 44rem) {
      article {
        grid-template-columns: 1fr 1fr;
        align-items: start;
      }
    }
    nav {
      grid-column: 1 / -1;
      font-size: 0.85rem;
      color: var(--text-muted);
    }
    nav a {
      color: inherit;
    }
    figure {
      margin: 0;
      display: grid;
      place-content: center;
      aspect-ratio: 4 / 3;
      font-size: 6rem;
      border-radius: var(--radius);
      background: light-dark(
        oklch(93% 0.055 var(--tile-hue)),
        oklch(30% 0.05 var(--tile-hue))
      );
    }
    h1 {
      margin: 0 0 0.4rem;
      font-size: clamp(1.6rem, 4cqi, 2.3rem);
      line-height: 1.12;
      text-wrap: balance;
    }
    .price {
      font-size: 1.4rem;
      font-weight: 700;
      font-variant-numeric: tabular-nums;
    }
    .stock {
      display: inline-block;
      margin-inline-start: 0.7rem;
      padding: 0.15rem 0.6rem;
      border-radius: 1rem;
      font-size: 0.8rem;
      font-weight: 600;
      background: color-mix(in oklch, var(--brand) 14%, transparent);
      color: var(--brand);
    }
    .stock.out {
      background: color-mix(in oklch, var(--danger) 14%, transparent);
      color: var(--danger);
    }
    .desc {
      color: var(--text-muted);
      line-height: 1.65;
      text-wrap: pretty;
      max-inline-size: 55ch;
    }
    .actions {
      margin-block: 1.4rem;
    }
    .meta {
      font-size: 0.75rem;
      color: var(--text-muted);
    }
  `;

  @property({ attribute: false }) product!: ProductDetail;

  render() {
    const p = this.product;
    const inStock = p.stock > 0;
    return html`
      <article>
        <nav aria-label="Breadcrumb">
          <a href="/">Shop</a> / <a href="/category/${p.category}">${p.category}</a> / ${p.name}
        </nav>
        <figure
          style=${styleMap({
            '--tile-hue': String(p.hue),
            'view-transition-name': `product-${p.id}`,
          })}
          aria-hidden="true"
        >
          ${p.emoji}
        </figure>
        <div>
          <h1>${p.name}</h1>
          <p>
            <span class="price">${formatPrice(p.price)}</span>
            <span class="stock ${inStock ? '' : 'out'}">
              ${inStock ? `${p.stock} in stock` : 'Out of stock'}
            </span>
          </p>
          <p class="desc">${p.description}</p>
          <div class="actions">
            <slot name="actions"></slot>
          </div>
          <p class="meta">Availability checked server-side at ${p.fetchedAt} — this page is rendered per request.</p>
        </div>
      </article>
    `;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'product-page': ProductPage;
  }
}
