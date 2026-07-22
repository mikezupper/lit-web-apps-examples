import { LitElement, html, css } from 'lit';
import { customElement } from 'lit/decorators.js';
import { provide } from '@lit/context';
import { servicesContext, sessionContext, type Services, type Session } from '../state/context.js';
import { HttpProductApi } from '../services/http-product-api.js';

/**
 * Client-only app shell for CSR pages (/cart, /checkout). Provides services
 * and session via @lit/context to everything slotted beneath it — pages
 * consume the ProductApi without knowing which implementation they get.
 */
@customElement('shop-shell')
export class ShopShell extends LitElement {
  static styles = css`
    :host {
      display: block;
    }
  `;

  @provide({ context: servicesContext })
  services: Services = { products: new HttpProductApi() };

  @provide({ context: sessionContext })
  session: Session = { user: null };

  render() {
    return html`<slot></slot>`;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'shop-shell': ShopShell;
  }
}
