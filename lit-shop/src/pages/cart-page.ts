import { LitElement, html, css, nothing } from 'lit';
import { customElement } from 'lit/decorators.js';
import { repeat } from 'lit/directives/repeat.js';
import { styleMap } from 'lit/directives/style-map.js';
import { SignalWatcher } from '@lit-labs/signals';
import { consume } from '@lit/context';
import { Task } from '@lit/task';
import { servicesContext, type Services } from '../state/context.js';
import { cartItems, cartTotal, loadCart, removeFromCart, setQty } from '../state/cart.js';
import { formatPrice } from '../lib/format.js';

/**
 * CSR page — never server-rendered (the server emits only the bare tag).
 * Reads the signals cart store directly; uses the context-provided ProductApi
 * + @lit/task for the client-side "you might also like" strip.
 */
@customElement('cart-page')
export class CartPage extends SignalWatcher(LitElement) {
  static styles = css`
    :host {
      display: block;
      max-inline-size: 46rem;
      margin-inline: auto;
      padding: 2.5rem 1rem;
    }
    h1 {
      margin: 0 0 1.5rem;
      font-size: clamp(1.7rem, 5vw, 2.3rem);
    }
    .line {
      display: grid;
      grid-template-columns: auto 1fr auto auto;
      align-items: center;
      gap: 0.9rem;
      padding-block: 0.9rem;
      border-block-end: 1px solid var(--border);
    }
    /* :has() — highlight the row whose stepper has focus. */
    .line:has(:focus-visible) {
      background: color-mix(in oklch, var(--brand) 6%, transparent);
    }
    .tile {
      display: grid;
      place-content: center;
      inline-size: 3.4rem;
      aspect-ratio: 1;
      font-size: 1.6rem;
      border-radius: 0.6rem;
      background: light-dark(
        oklch(93% 0.055 var(--tile-hue)),
        oklch(30% 0.05 var(--tile-hue))
      );
    }
    .name {
      font-weight: 600;
    }
    .name a {
      color: inherit;
      text-decoration: none;
    }
    .name a:hover {
      color: var(--brand);
    }
    .each {
      display: block;
      color: var(--text-muted);
      font-size: 0.8rem;
    }
    .qty {
      display: inline-flex;
      align-items: center;
      border: 1px solid var(--border);
      border-radius: 0.5rem;
      overflow: clip;
    }
    .qty button {
      inline-size: 2rem;
      block-size: 2.2rem;
      border: none;
      background: none;
      color: inherit;
      font: inherit;
      cursor: pointer;
    }
    .qty button:hover {
      background: color-mix(in oklch, var(--brand) 12%, transparent);
    }
    .qty span {
      min-inline-size: 1.8rem;
      text-align: center;
      font-variant-numeric: tabular-nums;
    }
    .sum {
      font-variant-numeric: tabular-nums;
      font-weight: 650;
      min-inline-size: 4.5rem;
      text-align: end;
    }
    .remove {
      grid-column: 4;
      justify-self: end;
      border: none;
      background: none;
      color: var(--text-muted);
      font-size: 0.8rem;
      cursor: pointer;
      padding: 0;
    }
    .remove:hover {
      color: var(--danger);
    }
    .total {
      display: flex;
      justify-content: space-between;
      align-items: center;
      padding-block: 1.2rem;
      font-size: 1.15rem;
      font-weight: 700;
      font-variant-numeric: tabular-nums;
    }
    .checkout {
      display: inline-block;
      padding: 0.8rem 1.6rem;
      border-radius: 0.7rem;
      background: var(--brand);
      color: var(--brand-contrast);
      font-weight: 650;
      text-decoration: none;
    }
    .checkout:hover {
      background: var(--brand-hover);
    }
    .empty {
      text-align: center;
      color: var(--text-muted);
      padding: 3rem 1rem;
    }
    .empty a {
      color: var(--brand);
      font-weight: 650;
    }
    .suggest {
      margin-block-start: 2.5rem;
    }
    .suggest h2 {
      font-size: 1rem;
      color: var(--text-muted);
    }
    .suggest ul {
      display: flex;
      gap: 0.8rem;
      list-style: none;
      margin: 0;
      padding: 0;
      flex-wrap: wrap;
    }
    .suggest a {
      display: inline-flex;
      align-items: center;
      gap: 0.5rem;
      padding: 0.5rem 0.9rem;
      border: 1px solid var(--border);
      border-radius: 0.6rem;
      text-decoration: none;
      color: inherit;
      font-size: 0.9rem;
    }
    .suggest a:hover {
      border-color: var(--brand);
    }
  `;

  @consume({ context: servicesContext, subscribe: true })
  services?: Services;

  #suggestions = new Task(this, {
    args: () => [this.services] as const,
    task: async ([services]) => {
      if (!services) return [];
      const all = await services.products.listProducts();
      const inCart = new Set(cartItems.get().map((i) => i.id));
      return all.filter((p) => !inCart.has(p.id)).slice(0, 3);
    },
  });

  connectedCallback() {
    super.connectedCallback();
    loadCart();
  }

  render() {
    const items = cartItems.get();
    if (items.length === 0) {
      return html`
        <h1>Your cart</h1>
        <p class="empty">Nothing here yet. <a href="/">Browse the shop</a> and add something.</p>
      `;
    }
    return html`
      <h1>Your cart</h1>
      <div role="list">
        ${repeat(
          items,
          (i) => i.id,
          (i) => html`
            <div class="line" role="listitem">
              <span class="tile" style=${styleMap({ '--tile-hue': String(i.hue) })} aria-hidden="true">${i.emoji}</span>
              <span class="name">
                <a href="/products/${i.id}">${i.name}</a>
                <span class="each">${formatPrice(i.price)} each</span>
              </span>
              <span class="qty" role="group" aria-label="Quantity for ${i.name}">
                <button @click=${() => setQty(i.id, i.qty - 1)} aria-label="Decrease">−</button>
                <span>${i.qty}</span>
                <button @click=${() => setQty(i.id, i.qty + 1)} aria-label="Increase">+</button>
              </span>
              <span class="sum">${formatPrice(i.price * i.qty)}</span>
              <button class="remove" @click=${() => removeFromCart(i.id)}>Remove</button>
            </div>
          `,
        )}
      </div>
      <p class="total"><span>Total</span><span>${formatPrice(cartTotal.get())}</span></p>
      <a class="checkout" href="/checkout">Proceed to checkout</a>
      ${this.#suggestions.render({
        complete: (products) =>
          products.length
            ? html`
                <div class="suggest">
                  <h2>You might also like</h2>
                  <ul>
                    ${products.map(
                      (p) => html`<li><a href="/products/${p.id}"><span aria-hidden="true">${p.emoji}</span> ${p.name}</a></li>`,
                    )}
                  </ul>
                </div>
              `
            : nothing,
      })}
    `;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'cart-page': CartPage;
  }
}
