import { LitElement, html, css } from 'lit';
import { customElement, property, state } from 'lit/decorators.js';
import { getPageData } from '../state/page-data.js';
import { addToCart, loadCart } from '../state/cart.js';

/**
 * Add-to-cart island (wakes on interaction). Slotted into <product-page> so
 * it sits in document-level LIGHT DOM — findable by entry-client without
 * shadow-root walking.
 *
 * Mismatch-proof: the template depends only on attribute-carried state
 * (`soldout`, stamped by the server) and local defaults (qty=1), so server
 * HTML and the client's first render are identical. The product payload for
 * the actual add action comes from __DATA__ (seeded before this module is
 * ever imported).
 */
@customElement('add-to-cart')
export class AddToCart extends LitElement {
  static styles = css`
    :host {
      display: flex;
      flex-wrap: wrap;
      gap: 0.6rem;
      align-items: center;
    }
    .qty {
      display: inline-flex;
      align-items: center;
      border: 1px solid var(--border);
      border-radius: 0.6rem;
      overflow: clip;
    }
    .qty button {
      inline-size: 2.4rem;
      block-size: 2.6rem;
      border: none;
      background: none;
      color: inherit;
      font: inherit;
      font-size: 1.1rem;
      cursor: pointer;
    }
    .qty button:hover {
      background: color-mix(in oklch, var(--brand) 12%, transparent);
    }
    .qty span {
      min-inline-size: 2rem;
      text-align: center;
      font-variant-numeric: tabular-nums;
    }
    .add {
      block-size: 2.6rem;
      padding-inline: 1.4rem;
      border: none;
      border-radius: 0.6rem;
      background: var(--brand);
      color: var(--brand-contrast);
      font: inherit;
      font-weight: 650;
      cursor: pointer;
      transition: background 0.15s ease-out;
    }
    .add:hover {
      background: var(--brand-hover);
    }
    .add:disabled {
      background: color-mix(in oklch, var(--text) 20%, var(--surface));
      color: var(--text-muted);
      cursor: not-allowed;
    }
    .added {
      color: var(--brand);
      font-weight: 600;
      font-size: 0.9rem;
    }
  `;

  /** Server-stamped via `?soldout=` so both renders agree without JS data. */
  @property({ type: Boolean }) soldout = false;

  @state() private qty = 1;
  @state() private justAdded = false;

  #confirmTimer?: ReturnType<typeof setTimeout>;

  firstUpdated() {
    loadCart(); // post-hydration; keeps the badge and cart page in sync
  }

  disconnectedCallback() {
    super.disconnectedCallback();
    clearTimeout(this.#confirmTimer);
  }

  #add = () => {
    const product = getPageData().product;
    if (!product) return;
    addToCart(
      {
        id: product.id,
        name: product.name,
        price: product.price,
        emoji: product.emoji,
        hue: product.hue,
      },
      this.qty,
    );
    this.qty = 1;
    this.justAdded = true;
    clearTimeout(this.#confirmTimer);
    this.#confirmTimer = setTimeout(() => (this.justAdded = false), 2000);
  };

  render() {
    return html`
      <div class="qty" role="group" aria-label="Quantity">
        <button @click=${() => (this.qty = Math.max(1, this.qty - 1))} aria-label="Decrease quantity">−</button>
        <span aria-live="polite">${this.qty}</span>
        <button @click=${() => (this.qty = this.qty + 1)} aria-label="Increase quantity">+</button>
      </div>
      <button class="add" ?disabled=${this.soldout} @click=${this.#add}>
        ${this.soldout ? 'Sold out' : 'Add to cart'}
      </button>
      ${this.justAdded ? html`<span class="added" role="status">Added ✓</span>` : ''}
    `;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'add-to-cart': AddToCart;
  }
}
