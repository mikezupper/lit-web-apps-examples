import { LitElement, html, css } from 'lit';
import { customElement, property } from 'lit/decorators.js';
import { repeat } from 'lit/directives/repeat.js';
import type { Category, Product } from '../services/product-api.js';
import '../components/product-card.js';

/**
 * SSG page: hero + category links + full product grid. Rendered once at
 * build time; ships zero component JavaScript to the client.
 * The grid is container-query-driven: it responds to its own width.
 */
@customElement('home-page')
export class HomePage extends LitElement {
  static styles = css`
    :host {
      display: block;
      container-type: inline-size;
    }
    .hero {
      text-align: center;
      padding: 4.5rem 1rem 3rem;
    }
    h1 {
      margin: 0 0 0.6rem;
      font-size: clamp(2.2rem, 6cqi, 3.6rem);
      line-height: 1.08;
      text-wrap: balance;
      background: linear-gradient(in oklch 100deg, var(--brand), oklch(from var(--brand) l c calc(h + 70)));
      background-clip: text;
      color: transparent;
    }
    .tagline {
      margin: 0 auto 2rem;
      max-inline-size: 42rem;
      color: var(--text-muted);
      font-size: 1.15rem;
      text-wrap: pretty;
    }
    .cats {
      display: flex;
      justify-content: center;
      flex-wrap: wrap;
      gap: 0.8rem;
    }
    .cats a {
      display: inline-block;
      padding: 0.7rem 1.4rem;
      border-radius: 0.7rem;
      font-weight: 650;
      text-decoration: none;
      border: 1px solid var(--border);
      color: inherit;
      transition: border-color 0.15s ease-out, background 0.15s ease-out;
    }
    .cats a:hover,
    .cats a:focus-visible {
      border-color: var(--brand);
      background: color-mix(in oklch, var(--brand) 10%, transparent);
    }
    .cats a.primary {
      background: var(--brand);
      border-color: var(--brand);
      color: var(--brand-contrast);
    }
    .cats a.primary:hover {
      background: var(--brand-hover);
    }
    section {
      max-inline-size: 68rem;
      margin-inline: auto;
      padding: 1rem;
    }
    h2 {
      font-size: 1.3rem;
      margin-block: 1.5rem 1rem;
    }
    .grid {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(min(14rem, 100%), 1fr));
      gap: 1rem;
    }
    /* Container query: roomier cards once the grid itself is wide. */
    @container (inline-size > 56rem) {
      .grid {
        grid-template-columns: repeat(4, 1fr);
        gap: 1.25rem;
      }
    }
  `;

  @property({ attribute: false }) categories: Category[] = [];
  @property({ attribute: false }) products: Product[] = [];

  render() {
    return html`
      <section class="hero">
        <h1>Goods for people who ship.</h1>
        <p class="tagline">
          lit-shop is a storefront built from pure web components — prerendered
          to static HTML, streamed per request where it matters, and fully
          client-side only where it must be.
        </p>
        <nav class="cats" aria-label="Categories">
          ${this.categories.map(
            (c, i) => html`<a class=${i === 0 ? 'primary' : ''} href="/category/${c.slug}">${c.name}</a>`,
          )}
        </nav>
      </section>
      <section>
        <h2>Everything in the shop</h2>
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
    'home-page': HomePage;
  }
}
