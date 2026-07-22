import { LitElement, html, css } from 'lit';
import { customElement, property } from 'lit/decorators.js';
import { repeat } from 'lit/directives/repeat.js';
import type { Category, Product } from '../services/product-api.js';
import '../components/product-card.js';

/**
 * SSG page: one prerendered file per category (route paths() expansion).
 * Product grid responds to its container, not the viewport.
 */
@customElement('category-page')
export class CategoryPage extends LitElement {
  static styles = css`
    :host {
      display: block;
      container-type: inline-size;
    }
    header {
      max-inline-size: 68rem;
      margin-inline: auto;
      padding: 2.5rem 1rem 0.5rem;
    }
    nav {
      font-size: 0.85rem;
      color: var(--text-muted);
    }
    nav a {
      color: inherit;
    }
    h1 {
      margin: 0.4rem 0 0.3rem;
      font-size: clamp(1.7rem, 4cqi, 2.4rem);
      text-wrap: balance;
    }
    .tagline {
      margin: 0;
      color: var(--text-muted);
      text-wrap: pretty;
    }
    .count {
      font-variant-numeric: tabular-nums;
    }
    section {
      max-inline-size: 68rem;
      margin-inline: auto;
      padding: 1.5rem 1rem;
    }
    .grid {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(min(14rem, 100%), 1fr));
      gap: 1rem;
    }
    @container (inline-size > 56rem) {
      .grid {
        grid-template-columns: repeat(3, 1fr);
        gap: 1.25rem;
      }
    }
  `;

  @property({ attribute: false }) category!: Category;
  @property({ attribute: false }) products: Product[] = [];

  render() {
    return html`
      <header>
        <nav aria-label="Breadcrumb"><a href="/">Shop</a> / ${this.category.name}</nav>
        <h1>${this.category.name}</h1>
        <p class="tagline">
          ${this.category.tagline}
          <span class="count">· ${this.products.length} products</span>
        </p>
      </header>
      <section>
        <div class="grid">
          ${repeat(
            this.products,
            (p) => p.id,
            (p) => html`<product-card .product=${p}></product-card>`,
          )}
        </div>
      </section>
    `;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'category-page': CategoryPage;
  }
}
