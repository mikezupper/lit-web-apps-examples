import { LitElement, html, css } from 'lit';
import { customElement } from 'lit/decorators.js';

/**
 * Theme toggle island (wakes on idle).
 *
 * The template is deliberately STATIC — both icons always render, and global
 * CSS picks the visible one via `html[data-theme] theme-toggle::part(...)`.
 * That way the server-rendered DOM always matches the client's first render
 * regardless of the user's stored theme: zero hydration-mismatch risk.
 */
@customElement('theme-toggle')
export class ThemeToggle extends LitElement {
  static styles = css`
    button {
      background: none;
      border: 1px solid var(--border);
      border-radius: 0.5rem;
      padding: 0.35rem 0.6rem;
      font-size: 1rem;
      cursor: pointer;
      line-height: 1;
    }
    button:hover {
      border-color: var(--accent);
    }
  `;

  #toggle = () => {
    const root = document.documentElement;
    const next = root.dataset.theme === 'dark' ? 'light' : 'dark';
    root.dataset.theme = next;
    localStorage.setItem('theme', next);
  };

  render() {
    return html`
      <button @click=${this.#toggle} aria-label="Toggle color theme">
        <span part="sun" aria-hidden="true">☀️</span><span part="moon" aria-hidden="true">🌙</span>
      </button>
    `;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'theme-toggle': ThemeToggle;
  }
}
