/**
 * Board store — a plain module IS the store (lit-web-apps skill,
 * data-and-state.md). Shared reactive state lives in @lit-labs/signals;
 * every mutation is an immutable reassignment and is persisted to
 * localStorage synchronously so the store needs no effect machinery.
 */
import { signal, computed } from '@lit-labs/signals';

export type ColumnId = 'todo' | 'doing' | 'done';

export interface Card {
  readonly id: string;
  readonly title: string;
  readonly notes: string;
  readonly column: ColumnId;
}

export interface Column {
  readonly id: ColumnId;
  readonly label: string;
}

export const COLUMNS: readonly Column[] = [
  { id: 'todo', label: 'To Do' },
  { id: 'doing', label: 'Doing' },
  { id: 'done', label: 'Done' },
];

export const STORAGE_KEY = 'lit-tasks:board:v1';

/** Single source of truth. Card order within a column = array order. */
const cardsSignal = signal<readonly Card[]>([]);

/** Read-only view for components: `cards.get()` inside render(). */
export const cards = cardsSignal;

/** Cards grouped by column, preserving array order. */
export const cardsByColumn = computed(() => {
  const map = new Map<ColumnId, Card[]>(COLUMNS.map((c) => [c.id, []]));
  for (const card of cardsSignal.get()) map.get(card.column)!.push(card);
  return map as ReadonlyMap<ColumnId, readonly Card[]>;
});

export const cardCount = computed(() => cardsSignal.get().length);

// ---------------------------------------------------------------------------
// Mutations — immutable updates only, each followed by a persistence write.
// ---------------------------------------------------------------------------

function commit(next: readonly Card[]): void {
  cardsSignal.set(next);
  save(next);
}

export function addCard(input: {
  title: string;
  notes?: string;
  column: ColumnId;
}): Card {
  const card: Card = {
    id: crypto.randomUUID(),
    title: input.title.trim(),
    notes: input.notes?.trim() ?? '',
    column: input.column,
  };
  commit([...cardsSignal.get(), card]);
  return card;
}

/**
 * Patch a card's fields. If the column changes, the card moves to the END of
 * the target column (deterministic, matches user expectation when re-filing
 * from the edit dialog).
 */
export function updateCard(
  id: string,
  patch: Partial<Pick<Card, 'title' | 'notes' | 'column'>>,
): void {
  const list = cardsSignal.get();
  const current = list.find((c) => c.id === id);
  if (!current) return;
  const next: Card = {
    ...current,
    ...patch,
    title: (patch.title ?? current.title).trim(),
    notes: (patch.notes ?? current.notes).trim(),
  };
  if (next.column !== current.column) {
    // Re-filed: drop from old position, append after the target column's cards.
    commit(insertAt(list.filter((c) => c.id !== id), next, Number.MAX_SAFE_INTEGER));
  } else {
    commit(list.map((c) => (c.id === id ? next : c)));
  }
}

export function deleteCard(id: string): void {
  commit(cardsSignal.get().filter((c) => c.id !== id));
}

/**
 * Move a card to `column` at `index` — where `index` is the position within
 * the target column counted AFTER the card has been removed from its old
 * position. Indexes are clamped; out-of-range means "append".
 */
export function moveCard(id: string, column: ColumnId, index: number): void {
  const list = cardsSignal.get();
  const card = list.find((c) => c.id === id);
  if (!card) return;
  const without = list.filter((c) => c.id !== id);
  commit(insertAt(without, { ...card, column }, index));
}

/** Position of a card within its own column (or -1). */
export function indexInColumn(id: string): number {
  const card = cardsSignal.get().find((c) => c.id === id);
  if (!card) return -1;
  return (cardsByColumn.get().get(card.column) ?? []).findIndex((c) => c.id === id);
}

/** Insert `card` into `list` so it lands at `index` within its column. */
function insertAt(list: readonly Card[], card: Card, index: number): Card[] {
  const columnPositions: number[] = [];
  list.forEach((c, i) => {
    if (c.column === card.column) columnPositions.push(i);
  });
  const clamped = Math.max(0, Math.min(index, columnPositions.length));
  const arrayIndex =
    clamped < columnPositions.length
      ? columnPositions[clamped]
      : columnPositions.length > 0
        ? columnPositions[columnPositions.length - 1] + 1
        : list.length;
  return [...list.slice(0, arrayIndex), card, ...list.slice(arrayIndex)];
}

// ---------------------------------------------------------------------------
// Persistence — plain JSON in localStorage, defensively parsed.
// ---------------------------------------------------------------------------

interface PersistedBoard {
  version: 1;
  cards: readonly Card[];
}

export function serialize(list: readonly Card[]): string {
  const doc: PersistedBoard = { version: 1, cards: list };
  return JSON.stringify(doc);
}

/** Parse persisted JSON; returns null for anything malformed. */
export function deserialize(raw: string): Card[] | null {
  try {
    const doc = JSON.parse(raw) as unknown;
    if (typeof doc !== 'object' || doc === null) return null;
    const { version, cards: list } = doc as Partial<PersistedBoard>;
    if (version !== 1 || !Array.isArray(list)) return null;
    const valid = COLUMNS.map((c) => c.id) as string[];
    const out: Card[] = [];
    for (const c of list) {
      if (
        typeof c !== 'object' || c === null ||
        typeof c.id !== 'string' ||
        typeof c.title !== 'string' ||
        typeof c.notes !== 'string' ||
        !valid.includes(c.column as string)
      ) {
        return null;
      }
      out.push({ id: c.id, title: c.title, notes: c.notes, column: c.column });
    }
    return out;
  } catch {
    return null;
  }
}

function storage(): Storage | null {
  // Guarded: absent in Node tests unless stubbed; may throw in locked-down
  // browser contexts.
  try {
    return globalThis.localStorage ?? null;
  } catch {
    return null;
  }
}

function save(list: readonly Card[]): void {
  try {
    storage()?.setItem(STORAGE_KEY, serialize(list));
  } catch {
    // Quota/private-mode failures must never break the app.
  }
}

export function loadPersisted(): Card[] | null {
  const raw = storage()?.getItem(STORAGE_KEY);
  return raw == null ? null : deserialize(raw);
}

/** Test/seed hook: set state directly without persisting. */
export function resetBoard(initial: readonly Card[] = []): void {
  cardsSignal.set(initial);
}

/** App entry: hydrate from storage, or seed a first-run board. */
export function initBoard(): void {
  resetBoard(loadPersisted() ?? seedCards());
}

function seedCards(): Card[] {
  const seed = (title: string, notes: string, column: ColumnId): Card => ({
    id: crypto.randomUUID(),
    title,
    notes,
    column,
  });
  return [
    seed('Drag me to another column', 'Pointer drag uses setPointerCapture — try touch too (use the grip).', 'todo'),
    seed('Try the keyboard', 'Focus a card, then Arrow keys move it. Enter edits, Delete removes.', 'todo'),
    seed('Open my context menu', 'The three-dot button is a native popover — no portal, no library.', 'doing'),
    seed('Watch the FLIP animation', '@lit-labs/motion animates moves, even across columns.', 'done'),
  ];
}
