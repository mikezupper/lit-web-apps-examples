import { LitElement, html, css } from 'lit';
import { customElement } from 'lit/decorators.js';

/**
 * A structural card with header/media/body/footer regions. Purely
 * compositional — no reactive properties, just slots, parts, and
 * container-query responsive padding: the card responds to ITS OWN width
 * (sidebar vs. main column), never the viewport.
 *
 * Empty regions collapse automatically via `:host(:has([slot=...]))` —
 * pure CSS, SSR-safe, no slotchange bookkeeping.
 *
 * Theming: consumes `--ui-*` tokens only (see tokens.css).
 *
 * @slot header - Card title area.
 * @slot media - Full-bleed media (image/video) above the header.
 * @slot - Card body content.
 * @slot footer - Action row.
 *
 * @csspart base - Outer wrapper.
 * @csspart header - Header region.
 * @csspart media - Media region.
 * @csspart body - Body region.
 * @csspart footer - Footer region.
 */
@customElement('ui-card')
export class UiCard extends LitElement {
  static styles = css`
    :host {
      display: block;
      container-type: inline-size;
      font-family: var(--ui-font);
      color: var(--ui-color-text);
    }
    :host([hidden]) {
      display: none;
    }

    .base {
      background: var(--ui-color-surface-raised);
      border: 1px solid var(--ui-color-border);
      border-radius: var(--ui-radius-lg);
      box-shadow: var(--ui-shadow-1);
      overflow: clip;
    }

    /* Container-query responsive padding: regions carry a private --_pad
       that widens when the CARD (not the viewport) has room. */
    .region {
      --_pad: var(--ui-space-4);
    }
    @container (inline-size > 30rem) {
      .region {
        --_pad: var(--ui-space-6);
      }
    }

    /* Regions collapse when their slot has no assigned nodes — detected
       from the light DOM via :host(:has(...)). */
    .media,
    .header,
    .footer {
      display: none;
    }
    :host(:has([slot='media'])) .media {
      display: block;
    }
    :host(:has([slot='header'])) .header {
      display: block;
      padding-block-start: var(--_pad);
      padding-inline: var(--_pad);
      font-size: var(--ui-text-lg);
      font-weight: var(--ui-weight-semibold);
      text-wrap: balance;
    }
    :host(:has([slot='footer'])) .footer {
      display: flex;
      justify-content: flex-end;
      gap: var(--ui-space-2);
      padding-block: var(--ui-space-3);
      padding-inline: var(--_pad);
      border-block-start: 1px solid var(--ui-color-border);
      background: color-mix(in oklch, var(--ui-color-text) 3%, var(--ui-color-surface-raised));
    }

    .body {
      padding: var(--_pad);
      line-height: var(--ui-leading);
    }
    .body ::slotted(p) {
      text-wrap: pretty;
    }

    slot[name='media']::slotted(*) {
      display: block;
      inline-size: 100%;
      max-inline-size: 100%;
      aspect-ratio: 16 / 9;
      object-fit: cover;
    }
  `;

  render() {
    return html`
      <div class="base" part="base">
        <div class="region media" part="media"><slot name="media"></slot></div>
        <div class="region header" part="header"><slot name="header"></slot></div>
        <div class="region body" part="body"><slot></slot></div>
        <div class="region footer" part="footer"><slot name="footer"></slot></div>
      </div>
    `;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'ui-card': UiCard;
  }
}
