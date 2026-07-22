import { LitElement, html, css } from 'lit';
import { customElement, property } from 'lit/decorators.js';
import type { Doc } from '../content/docs.js';

@customElement('docs-index-page')
export class DocsIndexPage extends LitElement {
  static styles = css`
    :host {
      display: block;
      max-width: 44rem;
      margin: 0 auto;
      padding: 2rem 1rem;
    }
    a.doc {
      display: block;
      background: var(--surface);
      border: 1px solid var(--border);
      border-radius: 0.75rem;
      padding: 1.25rem;
      margin-bottom: 1rem;
      text-decoration: none;
      color: inherit;
    }
    a.doc:hover {
      border-color: var(--accent);
    }
    h2 {
      margin: 0 0 0.25rem;
      color: var(--accent);
    }
    p {
      margin: 0;
      color: var(--muted);
    }
  `;

  @property({ attribute: false }) docs: Doc[] = [];

  render() {
    return html`
      <h1>Documentation</h1>
      ${this.docs.map(
        (d) => html`
          <a class="doc" href="/docs/${d.slug}">
            <h2>${d.title}</h2>
            <p>${d.description}</p>
          </a>
        `,
      )}
    `;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'docs-index-page': DocsIndexPage;
  }
}
