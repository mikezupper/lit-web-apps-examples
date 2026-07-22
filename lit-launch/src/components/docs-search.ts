import { LitElement, html, css, nothing } from 'lit';
import { customElement, state } from 'lit/decorators.js';
import { Task } from '@lit/task';
import type { SearchEntry } from '../content/docs.js';

/**
 * Docs search island (wakes on interaction — focus/pointer intent).
 *
 * Server renders the input + empty results (Task is INITIAL on both server
 * and client's first render, so hydration matches). On wake, firstUpdated()
 * syncs any characters the user typed before hydration into reactive state.
 */
@customElement('docs-search')
export class DocsSearch extends LitElement {
  static styles = css`
    :host {
      position: relative;
      display: block;
    }
    input {
      font: inherit;
      color: inherit;
      background: var(--surface);
      border: 1px solid var(--border);
      border-radius: 0.5rem;
      padding: 0.4rem 0.75rem;
      width: 14rem;
    }
    input:focus {
      outline: 2px solid var(--accent);
      outline-offset: 1px;
    }
    ul {
      position: absolute;
      top: calc(100% + 0.25rem);
      right: 0;
      width: 20rem;
      max-width: 80vw;
      margin: 0;
      padding: 0.25rem;
      list-style: none;
      background: var(--surface);
      border: 1px solid var(--border);
      border-radius: 0.5rem;
      box-shadow: 0 8px 24px rgb(0 0 0 / 0.15);
      z-index: 10;
    }
    a {
      display: block;
      padding: 0.5rem 0.6rem;
      border-radius: 0.35rem;
      text-decoration: none;
      color: inherit;
    }
    a:hover,
    a:focus {
      background: color-mix(in srgb, var(--accent) 12%, transparent);
    }
    .title {
      font-weight: 600;
      font-size: 0.9rem;
    }
    .text {
      color: var(--muted);
      font-size: 0.8rem;
      display: block;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
    .empty {
      padding: 0.5rem 0.6rem;
      color: var(--muted);
      font-size: 0.9rem;
    }
  `;

  @state() private query = '';

  #index?: Promise<SearchEntry[]>;

  #search = new Task(this, {
    args: () => [this.query] as const,
    task: async ([q], { signal }) => {
      const needle = q.trim().toLowerCase();
      if (needle.length < 2) return null;
      this.#index ??= fetch('/search-index.json', { signal }).then(
        (r) => r.json() as Promise<SearchEntry[]>,
      );
      const index = await this.#index;
      return index
        .filter((e) => `${e.title} ${e.text}`.toLowerCase().includes(needle))
        .slice(0, 8);
    },
  });

  firstUpdated() {
    // Recover keystrokes typed into the server-rendered input pre-hydration.
    const input = this.renderRoot.querySelector('input');
    if (input?.value) this.query = input.value;
  }

  render() {
    return html`
      <input
        type="search"
        placeholder="Search docs…"
        aria-label="Search documentation"
        @input=${(e: InputEvent) => (this.query = (e.target as HTMLInputElement).value)}
      >
      ${this.#search.render({
        complete: (hits) =>
          hits === null
            ? nothing
            : hits.length
              ? html`
                  <ul>
                    ${hits.map(
                      (h) => html`
                        <li>
                          <a href=${h.url}>
                            <span class="title">${h.title}</span>
                            <span class="text">${h.text}</span>
                          </a>
                        </li>
                      `,
                    )}
                  </ul>
                `
              : html`<ul><li class="empty">No results</li></ul>`,
      })}
    `;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'docs-search': DocsSearch;
  }
}
