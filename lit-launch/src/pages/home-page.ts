import { LitElement, html, css } from 'lit';
import { customElement } from 'lit/decorators.js';

interface Feature {
  icon: string;
  title: string;
  body: string;
}

const FEATURES: Feature[] = [
  {
    icon: '🪶',
    title: 'Zero JS by default',
    body: 'Pages are static HTML with Declarative Shadow DOM. Styles and content paint before any script loads.',
  },
  {
    icon: '🏝️',
    title: 'Islands, not apps',
    body: 'Interactivity hydrates lazily via the defer-hydration protocol — on idle, interaction, or visibility.',
  },
  {
    icon: '🔀',
    title: 'One pipeline, three modes',
    body: 'The same components render at build time (SSG), per request (SSR), or in the browser (CSR).',
  },
  {
    icon: '🧱',
    title: 'Standards all the way down',
    body: 'Custom elements, shadow DOM, ElementInternals, URLPattern. The platform is the framework.',
  },
  {
    icon: '📦',
    title: '~5 KB runtime',
    body: 'Lit is a thin layer over the platform — no virtual DOM, no hydration megabundle, no lock-in.',
  },
  {
    icon: '🦀',
    title: 'Any backend',
    body: 'Static output serves from a CDN, nginx, Go, or Rust. No Node runtime required in production.',
  },
];

@customElement('home-page')
export class HomePage extends LitElement {
  static styles = css`
    :host {
      display: block;
    }
    .hero {
      text-align: center;
      padding: 4rem 1rem 3rem;
    }
    h1 {
      font-size: clamp(2rem, 6vw, 3.5rem);
      margin: 0 0 0.5rem;
      line-height: 1.1;
    }
    .tagline {
      font-size: 1.25rem;
      color: var(--muted);
      max-width: 40rem;
      margin: 0 auto 2rem;
    }
    .cta {
      display: inline-block;
      background: var(--accent);
      color: var(--accent-contrast);
      padding: 0.75rem 1.5rem;
      border-radius: 0.5rem;
      font-weight: 600;
      text-decoration: none;
    }
    .cta:hover {
      filter: brightness(1.1);
    }
    .features {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(16rem, 1fr));
      gap: 1rem;
      padding: 1rem;
      max-width: 64rem;
      margin: 0 auto;
    }
    .card {
      background: var(--surface);
      border: 1px solid var(--border);
      border-radius: 0.75rem;
      padding: 1.25rem;
    }
    .card h2 {
      font-size: 1.05rem;
      margin: 0.5rem 0 0.25rem;
    }
    .card p {
      margin: 0;
      color: var(--muted);
      font-size: 0.95rem;
    }
    .icon {
      font-size: 1.5rem;
    }
  `;

  render() {
    return html`
      <section class="hero">
        <h1>Ship the platform.</h1>
        <p class="tagline">
          Lit Launch is a landing + docs starter built from pure web components —
          server-rendered to static HTML, hydrating only the islands that need it.
        </p>
        <a class="cta" href="/docs/getting-started">Get started</a>
      </section>
      <section class="features">
        ${FEATURES.map(
          (f) => html`
            <div class="card">
              <span class="icon" aria-hidden="true">${f.icon}</span>
              <h2>${f.title}</h2>
              <p>${f.body}</p>
            </div>
          `,
        )}
      </section>
    `;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'home-page': HomePage;
  }
}
