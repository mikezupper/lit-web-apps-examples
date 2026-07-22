import { LitElement, html, css, nothing } from 'lit';
import { customElement, property } from 'lit/decorators.js';
import type { Doc } from '../content/docs.js';

const anchor = (heading: string) => heading.toLowerCase().replace(/[^a-z0-9]+/g, '-');

@customElement('doc-page')
export class DocPage extends LitElement {
  static styles = css`
    :host {
      display: block;
      max-width: 44rem;
      margin: 0 auto;
      padding: 2rem 1rem;
    }
    .crumb {
      color: var(--muted);
      font-size: 0.9rem;
    }
    .crumb a {
      color: var(--accent);
      text-decoration: none;
    }
    h1 {
      margin: 0.25rem 0 0.5rem;
    }
    .lede {
      color: var(--muted);
      font-size: 1.1rem;
    }
    section {
      margin-top: 2rem;
    }
    h2 {
      border-bottom: 1px solid var(--border);
      padding-bottom: 0.35rem;
    }
    h2 a {
      color: inherit;
      text-decoration: none;
    }
  `;

  @property({ attribute: false }) doc?: Doc;

  render() {
    if (!this.doc) return nothing;
    return html`
      <p class="crumb"><a href="/docs">Docs</a> / ${this.doc.title}</p>
      <h1>${this.doc.title}</h1>
      <p class="lede">${this.doc.description}</p>
      ${this.doc.sections.map(
        (s) => html`
          <section id=${anchor(s.heading)}>
            <h2><a href="#${anchor(s.heading)}">${s.heading}</a></h2>
            <p>${s.body}</p>
          </section>
        `,
      )}
    `;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'doc-page': DocPage;
  }
}
