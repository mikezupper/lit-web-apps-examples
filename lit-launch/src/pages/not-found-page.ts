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
    a {
      color: var(--accent);
    }
  `;

  render() {
    return html`
      <h1>404</h1>
      <p>That page doesn't exist. <a href="/">Back to the launchpad</a>.</p>
    `;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'not-found-page': NotFoundPage;
  }
}
