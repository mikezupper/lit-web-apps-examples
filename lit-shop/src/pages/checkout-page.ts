import { LitElement, html, css } from 'lit';
import { customElement, state, query } from 'lit/decorators.js';
import { SignalWatcher } from '@lit-labs/signals';
import { consume } from '@lit/context';
import { sessionContext, type Session } from '../state/context.js';
import { cartItems, cartTotal, clearCart, loadCart } from '../state/cart.js';
import { formatPrice } from '../lib/format.js';
import '../components/shop-input.js';

/**
 * CSR checkout page. The form is composed of form-associated custom elements
 * (<shop-input> / ElementInternals): the native <form> sees them, blocks
 * submission while any is invalid, and FormData collects their values.
 * `form:has(:user-invalid)` styles the submit region — pure CSS, no
 * validity bookkeeping in JS. Confirmation is a native <dialog>.
 */
@customElement('checkout-page')
export class CheckoutPage extends SignalWatcher(LitElement) {
  static styles = css`
    :host {
      display: block;
      max-inline-size: 44rem;
      margin-inline: auto;
      padding: 2.5rem 1rem;
    }
    h1 {
      margin: 0 0 1.5rem;
      font-size: clamp(1.7rem, 5vw, 2.3rem);
    }
    .summary {
      border: 1px solid var(--border);
      border-radius: var(--radius);
      padding: 1rem 1.2rem;
      margin-block-end: 1.8rem;
      background: var(--surface-raised);
    }
    .summary ul {
      list-style: none;
      margin: 0;
      padding: 0;
      display: grid;
      gap: 0.35rem;
    }
    .summary li {
      display: flex;
      justify-content: space-between;
      gap: 1rem;
      font-size: 0.92rem;
      font-variant-numeric: tabular-nums;
    }
    .summary .total {
      border-block-start: 1px solid var(--border);
      margin-block-start: 0.5rem;
      padding-block-start: 0.5rem;
      font-weight: 700;
    }
    form {
      display: grid;
      gap: 1rem;
      grid-template-columns: 1fr 1fr;
    }
    .wide {
      grid-column: 1 / -1;
    }
    fieldset {
      display: contents;
      border: none;
    }
    legend {
      grid-column: 1 / -1;
      font-weight: 700;
      padding: 0;
      margin-block-start: 0.6rem;
    }
    button[type='submit'] {
      grid-column: 1 / -1;
      justify-self: start;
      padding: 0.85rem 1.8rem;
      border: none;
      border-radius: 0.7rem;
      background: var(--brand);
      color: var(--brand-contrast);
      font: inherit;
      font-weight: 650;
      cursor: pointer;
    }
    button[type='submit']:hover {
      background: var(--brand-hover);
    }
    /* :has() — while any field is user-invalid, mute the submit button. */
    form:has(:user-invalid) button[type='submit'] {
      opacity: 0.55;
    }
    button[disabled] {
      opacity: 0.55;
      cursor: progress;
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
    dialog {
      border: 1px solid var(--border);
      border-radius: var(--radius);
      background: var(--surface-raised);
      color: var(--text);
      padding: 2rem;
      max-inline-size: 24rem;
      text-align: center;
    }
    dialog::backdrop {
      background: oklch(15% 0.02 260 / 0.45);
      backdrop-filter: blur(6px);
    }
    dialog h2 {
      margin: 0 0 0.4rem;
    }
    dialog p {
      color: var(--text-muted);
      margin: 0 0 1.2rem;
    }
    dialog code {
      font-weight: 700;
      color: var(--brand);
    }
    dialog a {
      display: inline-block;
      padding: 0.6rem 1.3rem;
      border-radius: 0.6rem;
      background: var(--brand);
      color: var(--brand-contrast);
      font-weight: 650;
      text-decoration: none;
    }
    @media (max-width: 34rem) {
      form {
        grid-template-columns: 1fr;
      }
    }
  `;

  @consume({ context: sessionContext, subscribe: true })
  session?: Session;

  @state() private placing = false;
  @state() private orderId = '';

  @query('dialog') private dialog!: HTMLDialogElement;

  connectedCallback() {
    super.connectedCallback();
    loadCart();
  }

  #onSubmit = async (e: SubmitEvent) => {
    // Only fires when every FACE control reports valid.
    e.preventDefault();
    const form = e.target as HTMLFormElement;
    const data = new FormData(form);
    this.placing = true;
    // Fake payment processing.
    await new Promise((r) => setTimeout(r, 700));
    this.orderId = `LS-${Date.now().toString(36).toUpperCase()}`;
    this.placing = false;
    console.info('order placed for', data.get('email'));
    clearCart();
    this.dialog.showModal();
  };

  render() {
    const items = cartItems.get();
    const email = this.session?.user?.email ?? '';
    if (items.length === 0 && !this.orderId) {
      return html`
        <h1>Checkout</h1>
        <p class="empty">Your cart is empty. <a href="/">Find something first</a>.</p>
      `;
    }
    return html`
      <h1>Checkout</h1>
      <div class="summary">
        <ul>
          ${items.map(
            (i) => html`<li><span>${i.qty} × ${i.name}</span><span>${formatPrice(i.price * i.qty)}</span></li>`,
          )}
          <li class="total"><span>Total</span><span>${formatPrice(cartTotal.get())}</span></li>
        </ul>
      </div>
      <form @submit=${this.#onSubmit}>
        <fieldset>
          <legend>Contact</legend>
          <shop-input class="wide" label="Email" name="email" type="email" required
            autocomplete="email" .value=${email}
            hint="Enter a valid email address."></shop-input>
        </fieldset>
        <fieldset>
          <legend>Shipping</legend>
          <shop-input label="First name" name="firstName" required autocomplete="given-name"></shop-input>
          <shop-input label="Last name" name="lastName" required autocomplete="family-name"></shop-input>
          <shop-input class="wide" label="Address" name="address" required autocomplete="street-address"></shop-input>
          <shop-input label="City" name="city" required autocomplete="address-level2"></shop-input>
          <shop-input label="Postal code" name="postal" required pattern="[A-Za-z0-9 -]{3,10}"
            autocomplete="postal-code" hint="3–10 letters, digits, spaces or dashes."></shop-input>
        </fieldset>
        <fieldset>
          <legend>Payment (demo — nothing is charged)</legend>
          <shop-input class="wide" label="Card number" name="card" required
            pattern="[0-9]{16}" autocomplete="cc-number" placeholder="4242424242424242"
            hint="16 digits, no spaces."></shop-input>
        </fieldset>
        <button type="submit" ?disabled=${this.placing}>
          ${this.placing ? 'Placing order…' : `Pay ${formatPrice(cartTotal.get())}`}
        </button>
      </form>
      <dialog>
        <h2>Order confirmed 🎉</h2>
        <p>Thanks! Your order <code>${this.orderId}</code> is on its way. A confirmation email is pretend-heading to your inbox.</p>
        <a href="/">Continue shopping</a>
      </dialog>
    `;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'checkout-page': CheckoutPage;
  }
}
