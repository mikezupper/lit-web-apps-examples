import { LitElement, html, css } from 'lit';
import { customElement } from 'lit/decorators.js';
import { SignalWatcher } from '@lit-labs/signals';
import { cartCount, cartReady, loadCart } from '../state/cart.js';

/**
 * Cart badge island (wakes on idle) — lives in the document-level light DOM
 * header so entry-client's querySelectorAll finds it.
 *
 * Mismatch-proof by construction: the server renders with an EMPTY store
 * (cartReady=false → blank count), and the client's hydration render sees the
 * exact same state because localStorage is read only in firstUpdated(), i.e.
 * AFTER hydration. The real count then arrives as a normal signal update.
 */
@customElement('cart-badge')
export class CartBadge extends SignalWatcher(LitElement) {
  static styles = css`
    :host {
      display: block;
    }
    a {
      position: relative;
      display: grid;
      place-content: center;
      inline-size: 2.5rem;
      block-size: 2.5rem;
      border: 1px solid var(--border);
      border-radius: 0.6rem;
      color: inherit;
      text-decoration: none;
      transition: border-color 0.15s ease-out;
    }
    a:hover,
    a:focus-visible {
      border-color: var(--brand);
    }
    svg {
      inline-size: 1.15rem;
      block-size: 1.15rem;
    }
    .count {
      position: absolute;
      inset-block-start: -0.45rem;
      inset-inline-end: -0.45rem;
      min-inline-size: 1.15rem;
      block-size: 1.15rem;
      display: grid;
      place-content: center;
      padding-inline: 0.25rem;
      border-radius: 1rem;
      background: var(--brand);
      color: var(--brand-contrast);
      font-size: 0.68rem;
      font-weight: 700;
      font-variant-numeric: tabular-nums;
    }
    /* :empty keeps the bubble invisible until a real count lands. */
    .count:empty {
      display: none;
    }
  `;

  firstUpdated() {
    // Post-hydration only: pull the persisted cart into the signal store.
    loadCart();
  }

  render() {
    const n = cartReady.get() ? cartCount.get() : 0;
    return html`
      <a href="/cart" aria-label="Cart${n > 0 ? `, ${n} items` : ''}">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"
          stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
          <circle cx="9" cy="21" r="1.5"></circle>
          <circle cx="19" cy="21" r="1.5"></circle>
          <path d="M2 3h3l2.6 12.6a2 2 0 0 0 2 1.4h8.7a2 2 0 0 0 2-1.6L22 7H6"></path>
        </svg>
        <span class="count" part="count">${n > 0 ? n : ''}</span>
      </a>
    `;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'cart-badge': CartBadge;
  }
}
