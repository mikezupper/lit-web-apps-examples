/**
 * DragController — a reusable pointer-event drag & drop reactive controller
 * (lit-web-apps skill, interaction.md: "Drag/gesture logic → a reusable
 * GestureController (pointer events + setPointerCapture) rather than a
 * library").
 *
 * Generic over the dragged payload (TData) and the drop-target shape
 * (TTarget). The host wires it up with three callbacks and reads
 * `controller.session` in render() to draw a ghost / drop indicators.
 */
import type { ReactiveController, ReactiveControllerHost } from 'lit';

export interface DragSession<TData, TTarget> {
  readonly data: TData;
  /** Current pointer position (viewport coordinates). */
  readonly x: number;
  readonly y: number;
  /** Pointer offset inside the dragged element at grab time. */
  readonly grabX: number;
  readonly grabY: number;
  /** Source element size, for ghost sizing. */
  readonly width: number;
  readonly height: number;
  /** Current hit-tested drop target (null = nothing droppable under pointer). */
  readonly target: TTarget | null;
}

export interface DragOptions<TData, TTarget> {
  /** Map a pointer position to a drop target, or null. */
  hitTest(x: number, y: number, data: TData): TTarget | null;
  /** Commit a drop. Only called when a session is active and target non-null. */
  onDrop(data: TData, target: TTarget): void;
  onCancel?(data: TData): void;
  /** Movement (px) before a press becomes a drag. Default 5. */
  threshold?: number;
}

interface PendingDrag<TData> {
  data: TData;
  element: HTMLElement;
  pointerId: number;
  startX: number;
  startY: number;
}

export class DragController<TData, TTarget> implements ReactiveController {
  #host: ReactiveControllerHost;
  #options: DragOptions<TData, TTarget>;
  #pending: PendingDrag<TData> | null = null;
  #session: DragSession<TData, TTarget> | null = null;

  constructor(host: ReactiveControllerHost, options: DragOptions<TData, TTarget>) {
    this.#host = host;
    this.#options = options;
    host.addController(this);
  }

  /** Non-null while a drag is in progress (past the movement threshold). */
  get session(): DragSession<TData, TTarget> | null {
    return this.#session;
  }

  /**
   * Call from a `@pointerdown` binding on the draggable element
   * (`e.currentTarget` is captured as the drag source).
   */
  start(event: PointerEvent, data: TData): void {
    if (this.#pending || !event.isPrimary || event.button !== 0) return;
    // Never steal pointerdown from interactive controls inside the item.
    const origin = event.composedPath()[0];
    if (
      origin instanceof Element &&
      origin.closest('button, a, input, textarea, select, label, [popover]')
    ) {
      return;
    }
    const element = event.currentTarget as HTMLElement;
    this.#pending = {
      data,
      element,
      pointerId: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
    };
    element.setPointerCapture(event.pointerId);
    element.addEventListener('pointermove', this.#onPointerMove);
    element.addEventListener('pointerup', this.#onPointerUp);
    element.addEventListener('pointercancel', this.#onPointerCancel);
    window.addEventListener('keydown', this.#onKeyDown, true);
  }

  hostDisconnected(): void {
    this.#teardown();
  }

  #onPointerMove = (event: PointerEvent): void => {
    const pending = this.#pending;
    if (!pending || event.pointerId !== pending.pointerId) return;
    const { clientX: x, clientY: y } = event;

    if (!this.#session) {
      const threshold = this.#options.threshold ?? 5;
      if (Math.hypot(x - pending.startX, y - pending.startY) < threshold) return;
      const rect = pending.element.getBoundingClientRect();
      this.#session = {
        data: pending.data,
        x,
        y,
        grabX: pending.startX - rect.left,
        grabY: pending.startY - rect.top,
        width: rect.width,
        height: rect.height,
        target: null,
      };
    }

    this.#session = {
      ...this.#session,
      x,
      y,
      target: this.#options.hitTest(x, y, pending.data),
    };
    this.#host.requestUpdate();
  };

  #onPointerUp = (event: PointerEvent): void => {
    const pending = this.#pending;
    if (!pending || event.pointerId !== pending.pointerId) return;
    const session = this.#session;
    this.#teardown();
    if (session?.target != null) {
      this.#options.onDrop(session.data, session.target);
    }
  };

  #onPointerCancel = (event: PointerEvent): void => {
    if (event.pointerId !== this.#pending?.pointerId) return;
    this.#cancel();
  };

  #onKeyDown = (event: KeyboardEvent): void => {
    if (event.key === 'Escape' && this.#session) {
      event.preventDefault();
      event.stopPropagation();
      this.#cancel();
    }
  };

  #cancel(): void {
    const data = this.#pending?.data;
    const wasDragging = this.#session !== null;
    this.#teardown();
    if (wasDragging && data !== undefined) this.#options.onCancel?.(data);
  }

  #teardown(): void {
    const pending = this.#pending;
    if (pending) {
      const { element, pointerId } = pending;
      if (element.hasPointerCapture(pointerId)) element.releasePointerCapture(pointerId);
      element.removeEventListener('pointermove', this.#onPointerMove);
      element.removeEventListener('pointerup', this.#onPointerUp);
      element.removeEventListener('pointercancel', this.#onPointerCancel);
    }
    window.removeEventListener('keydown', this.#onKeyDown, true);
    this.#pending = null;
    this.#session = null;
    this.#host.requestUpdate();
  }
}
