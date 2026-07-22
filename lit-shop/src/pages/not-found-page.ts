import { LitElement, html, css } from 'lit';
import { customElement } from 'lit/decorators.js';

@customElement('not-found-page')
export class NotFoundPage extends LitElement {
  static styles = css`
    :host {
      display: block;
      text-align: center;
      padding: 6rem 1rem;
    }
    h1 {
      font-size: clamp(2rem, 6vw, 3rem);
      margin: 0 0 0.5rem;
    }
    p {
      color: var(--text-muted);
      margin: 0 0 1.5rem;
    }
    a {
      color: var(--brand);
      font-weight: 650;
    }
  `;

  render() {
    return html`
      <h1>404</h1>
      <p>That shelf is empty — the page you asked for doesn’t exist.</p>
      <a href="/">Back to the shop</a>
    `;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'not-found-page': NotFoundPage;
  }
}
