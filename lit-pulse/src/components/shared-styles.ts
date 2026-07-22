import { css } from 'lit';

/**
 * Shared shadow-DOM style fragments. Global styles do not pierce shadow
 * roots, so focus rings and card chrome are composed into each component's
 * `static styles` array (constructable stylesheets — parsed once, shared).
 */
export const controlStyles = css`
  :focus-visible {
    outline: 2px solid var(--accent);
    outline-offset: 2px;
  }

  button {
    background: none;
    border: 1px solid var(--border);
    border-radius: 0.5rem;
    color: inherit;
    cursor: pointer;
    padding: 0.4rem 0.75rem;
    min-block-size: 2.25rem;
    touch-action: manipulation;
  }

  button:hover {
    border-color: var(--accent);
  }
`;

export const cardStyles = css`
  .card {
    background: var(--surface-raised);
    border: 1px solid var(--border);
    border-radius: var(--radius);
    box-shadow: var(--shadow);
    padding: var(--space);
  }
`;
