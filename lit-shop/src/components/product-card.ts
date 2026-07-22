import { LitElement, html, css } from 'lit';
import { customElement, property } from 'lit/decorators.js';
import { styleMap } from 'lit/directives/style-map.js';
import type { Product } from '../services/product-api.js';
import { formatPrice } from '../lib/format.js';

/**
 * Static product card used in SSG grids. Never hydrated on the client — it's
 * pure server-rendered markup with Declarative Shadow DOM. The figure carries
 * a unique view-transition-name so cross-document navigations morph the tile
 * into the product page's hero image.
 */
@customElement('product-card')
export class ProductCard extends LitElement {
  static styles = css`
    :host {
      display: block;
    }
    a {
      display: grid;
      gap: 0.6rem;
      padding: 0.85rem;
      border: 1px solid var(--border);
      border-radius: var(--radius);
      background: var(--surface-raised);
      color: inherit;
      text-decoration: none;
      transition: border-color 0.2s ease-out, translate 0.2s ease-out, box-shadow 0.2s ease-out;
    }
    a:hover,
    a:focus-visible {
      border-color: color-mix(in oklch, var(--brand) 45%, var(--border));
      box-shadow: var(--shadow);
      translate: 0 -2px;
    }
    figure {
      margin: 0;
      display: grid;
      place-content: center;
      aspect-ratio: 4 / 3;
      font-size: 3rem;
      border-radius: calc(var(--radius) - 4px);
      background: light-dark(
        oklch(93% 0.055 var(--tile-hue)),
        oklch(30% 0.05 var(--tile-hue))
      );
    }
    h3 {
      margin: 0;
      font-size: 1rem;
      line-height: 1.3;
      text-wrap: balance;
    }
    p {
      margin: 0;
      color: var(--text-muted);
      font-size: 0.85rem;
      text-wrap: pretty;
    }
    .price {
      font-weight: 650;
      font-variant-numeric: tabular-nums;
      color: var(--text);
    }
  `;

  @property({ attribute: false }) product!: Product;

  render() {
    const p = this.product;
    return html`
      <a href="/products/${p.id}">
        <figure
          style=${styleMap({
            '--tile-hue': String(p.hue),
            'view-transition-name': `product-${p.id}`,
          })}
          aria-hidden="true"
        >
          ${p.emoji}
        </figure>
        <h3>${p.name}</h3>
        <p>${p.blurb}</p>
        <span class="price">${formatPrice(p.price)}</span>
      </a>
    `;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'product-card': ProductCard;
  }
}
