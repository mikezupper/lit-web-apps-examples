import { LitElement, html, css, nothing } from 'lit';
import { customElement, state } from 'lit/decorators.js';
import { Task } from '@lit/task';
import type { Category, Product } from '../services/product-api.js';
import { formatPrice } from '../lib/format.js';

interface ProductsIndex {
  categories: Category[];
  products: Product[];
}

/**
 * Header search island (wakes on interaction intent). Server renders the
 * input plus nothing — @lit/task is INITIAL on both the server and the
 * client's first render, so hydration matches by construction. The index is
 * the build-generated /products-index.json.
 */
@customElement('shop-search')
export class ShopSearch extends LitElement {
  static styles = css`
    :host {
      position: relative;
      display: block;
    }
    input {
      font: inherit;
      color: inherit;
      background: var(--surface);
      border: 1px solid var(--border);
      border-radius: 0.6rem;
      padding: 0.45rem 0.8rem;
      inline-size: clamp(9rem, 22vw, 15rem);
    }
    input:focus-visible {
      outline: 2px solid var(--brand);
      outline-offset: 1px;
    }
    ul {
      position: absolute;
      inset-block-start: calc(100% + 0.35rem);
      inset-inline-end: 0;
      inline-size: 21rem;
      max-inline-size: 85vw;
      margin: 0;
      padding: 0.3rem;
      list-style: none;
      background: var(--surface-raised);
      border: 1px solid var(--border);
      border-radius: 0.7rem;
      box-shadow: var(--shadow);
      z-index: 20;
    }
    a {
      display: grid;
      grid-template-columns: auto 1fr auto;
      align-items: center;
      gap: 0.6rem;
      padding: 0.5rem 0.6rem;
      border-radius: 0.45rem;
      text-decoration: none;
      color: inherit;
    }
    a:hover,
    a:focus-visible {
      background: color-mix(in oklch, var(--brand) 12%, transparent);
    }
    .emoji {
      font-size: 1.2rem;
    }
    .name {
      font-weight: 600;
      font-size: 0.9rem;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
    .price {
      color: var(--text-muted);
      font-size: 0.85rem;
      font-variant-numeric: tabular-nums;
    }
    .empty {
      padding: 0.5rem 0.6rem;
      color: var(--text-muted);
      font-size: 0.9rem;
    }
  `;

  @state() private query = '';

  #index?: Promise<ProductsIndex>;

  #search = new Task(this, {
    args: () => [this.query] as const,
    task: async ([q], { signal }) => {
      const needle = q.trim().toLowerCase();
      if (needle.length < 2) return null;
      this.#index ??= fetch('/products-index.json', { signal }).then(
        (r) => r.json() as Promise<ProductsIndex>,
      );
      const { products } = await this.#index;
      return products
        .filter((p) => `${p.name} ${p.blurb} ${p.category}`.toLowerCase().includes(needle))
        .slice(0, 6);
    },
  });

  firstUpdated() {
    // Recover keystrokes typed into the server-rendered input pre-hydration.
    const input = this.renderRoot.querySelector('input');
    if (input?.value) this.query = input.value;
  }

  render() {
    return html`
      <input
        type="search"
        placeholder="Search the shop…"
        aria-label="Search products"
        @input=${(e: InputEvent) => (this.query = (e.target as HTMLInputElement).value)}
      >
      ${this.#search.render({
        complete: (hits) =>
          hits === null
            ? nothing
            : hits.length
              ? html`
                  <ul>
                    ${hits.map(
                      (p) => html`
                        <li>
                          <a href="/products/${p.id}">
                            <span class="emoji" aria-hidden="true">${p.emoji}</span>
                            <span class="name">${p.name}</span>
                            <span class="price">${formatPrice(p.price)}</span>
                          </a>
                        </li>
                      `,
                    )}
                  </ul>
                `
              : html`<ul><li class="empty">No matching products</li></ul>`,
      })}
    `;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'shop-search': ShopSearch;
  }
}
