/**
 * Typed custom events. Every event the app dispatches across component
 * boundaries is declared on HTMLElementEventMap so `addEventListener` and
 * lit `@event` handler params are fully typed (lit-web-apps skill,
 * components.md).
 */

export type MoveDirection = 'left' | 'right' | 'up' | 'down';

export interface CardMoveDetail {
  id: string;
  direction: MoveDirection;
}

export interface CardActionDetail {
  id: string;
}

const options = { bubbles: true, composed: true } as const;

export const cardMoveEvent = (detail: CardMoveDetail) =>
  new CustomEvent('card-move', { detail, ...options });

export const cardEditEvent = (detail: CardActionDetail) =>
  new CustomEvent('card-edit', { detail, ...options });

export const cardDeleteEvent = (detail: CardActionDetail) =>
  new CustomEvent('card-delete', { detail, ...options });

declare global {
  interface HTMLElementEventMap {
    'card-move': CustomEvent<CardMoveDetail>;
    'card-edit': CustomEvent<CardActionDetail>;
    'card-delete': CustomEvent<CardActionDetail>;
  }
}
