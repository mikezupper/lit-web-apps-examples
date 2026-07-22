/**
 * Store-logic tests — plain Node environment (no DOM, no browser download).
 * localStorage is mocked per-test; the store reads it via globalThis.
 */
import { describe, it, expect, beforeEach, vi } from 'vitest';
import {
  STORAGE_KEY,
  type Card,
  addCard,
  cardCount,
  cards,
  cardsByColumn,
  deleteCard,
  deserialize,
  indexInColumn,
  initBoard,
  loadPersisted,
  moveCard,
  resetBoard,
  serialize,
  updateCard,
} from './board.js';

function memoryStorage(): Storage {
  const map = new Map<string, string>();
  return {
    get length() {
      return map.size;
    },
    clear: () => map.clear(),
    getItem: (k) => map.get(k) ?? null,
    key: (i) => [...map.keys()][i] ?? null,
    removeItem: (k) => void map.delete(k),
    setItem: (k, v) => void map.set(k, String(v)),
  };
}

const card = (id: string, column: Card['column'], title = id): Card => ({
  id,
  title,
  notes: '',
  column,
});

const idsIn = (column: Card['column']) =>
  (cardsByColumn.get().get(column) ?? []).map((c) => c.id);

beforeEach(() => {
  vi.stubGlobal('localStorage', memoryStorage());
  resetBoard();
});

describe('addCard', () => {
  it('appends to the end of the target column with a fresh id', () => {
    resetBoard([card('a', 'todo')]);
    const created = addCard({ title: '  New task  ', notes: ' n ', column: 'todo' });
    expect(created.id).toBeTruthy();
    expect(created.title).toBe('New task');
    expect(created.notes).toBe('n');
    expect(idsIn('todo')).toEqual(['a', created.id]);
    expect(cardCount.get()).toBe(2);
  });

  it('updates immutably — the previous snapshot is untouched', () => {
    resetBoard([card('a', 'todo')]);
    const before = cards.get();
    addCard({ title: 'x', column: 'doing' });
    expect(before).toHaveLength(1);
    expect(cards.get()).not.toBe(before);
    expect(cards.get()).toHaveLength(2);
  });
});

describe('moveCard', () => {
  it('reorders within a column (index counted after removal)', () => {
    resetBoard([card('a', 'todo'), card('b', 'todo'), card('c', 'todo')]);
    moveCard('a', 'todo', 2);
    expect(idsIn('todo')).toEqual(['b', 'c', 'a']);
    moveCard('a', 'todo', 0);
    expect(idsIn('todo')).toEqual(['a', 'b', 'c']);
  });

  it('moves across columns at a given index', () => {
    resetBoard([
      card('a', 'todo'),
      card('b', 'doing'),
      card('c', 'doing'),
    ]);
    moveCard('a', 'doing', 1);
    expect(idsIn('todo')).toEqual([]);
    expect(idsIn('doing')).toEqual(['b', 'a', 'c']);
    expect(cards.get().find((c) => c.id === 'a')?.column).toBe('doing');
  });

  it('moves into an empty column', () => {
    resetBoard([card('a', 'todo')]);
    moveCard('a', 'done', 0);
    expect(idsIn('todo')).toEqual([]);
    expect(idsIn('done')).toEqual(['a']);
  });

  it('clamps an out-of-range index to append', () => {
    resetBoard([card('a', 'todo'), card('b', 'doing')]);
    moveCard('a', 'doing', 99);
    expect(idsIn('doing')).toEqual(['b', 'a']);
    moveCard('a', 'doing', -5);
    expect(idsIn('doing')).toEqual(['a', 'b']);
  });

  it('ignores unknown ids', () => {
    resetBoard([card('a', 'todo')]);
    const before = cards.get();
    moveCard('nope', 'done', 0);
    expect(cards.get()).toBe(before);
  });
});

describe('updateCard / deleteCard', () => {
  it('patches title and notes in place', () => {
    resetBoard([card('a', 'todo'), card('b', 'todo')]);
    updateCard('a', { title: 'Renamed', notes: 'details' });
    expect(idsIn('todo')).toEqual(['a', 'b']);
    const a = cards.get().find((c) => c.id === 'a')!;
    expect(a.title).toBe('Renamed');
    expect(a.notes).toBe('details');
  });

  it('re-files to the end of the new column when the column changes', () => {
    resetBoard([card('a', 'todo'), card('b', 'doing'), card('c', 'doing')]);
    updateCard('a', { column: 'doing' });
    expect(idsIn('doing')).toEqual(['b', 'c', 'a']);
  });

  it('deletes a card', () => {
    resetBoard([card('a', 'todo'), card('b', 'todo')]);
    deleteCard('a');
    expect(idsIn('todo')).toEqual(['b']);
    expect(indexInColumn('a')).toBe(-1);
  });
});

describe('grouping helpers', () => {
  it('cardsByColumn groups in array order and includes empty columns', () => {
    resetBoard([card('a', 'done'), card('b', 'todo'), card('c', 'done')]);
    const map = cardsByColumn.get();
    expect([...map.keys()]).toEqual(['todo', 'doing', 'done']);
    expect(idsIn('done')).toEqual(['a', 'c']);
    expect(idsIn('doing')).toEqual([]);
  });

  it('indexInColumn reports the position within the card column', () => {
    resetBoard([card('a', 'todo'), card('b', 'done'), card('c', 'todo')]);
    expect(indexInColumn('c')).toBe(1);
    expect(indexInColumn('b')).toBe(0);
  });
});

describe('persistence', () => {
  it('writes to localStorage on every mutation', () => {
    resetBoard([]);
    const created = addCard({ title: 'persist me', column: 'todo' });
    const raw = localStorage.getItem(STORAGE_KEY);
    expect(raw).toBeTruthy();
    expect(deserialize(raw!)).toEqual([
      { id: created.id, title: 'persist me', notes: '', column: 'todo' },
    ]);

    moveCard(created.id, 'done', 0);
    expect(deserialize(localStorage.getItem(STORAGE_KEY)!)![0].column).toBe('done');

    deleteCard(created.id);
    expect(deserialize(localStorage.getItem(STORAGE_KEY)!)).toEqual([]);
  });

  it('round-trips order and content through serialize/deserialize', () => {
    const list = [card('a', 'todo'), card('b', 'doing', 'Title B'), card('c', 'done')];
    expect(deserialize(serialize(list))).toEqual(list);
  });

  it('rejects malformed payloads instead of throwing', () => {
    expect(deserialize('not json')).toBeNull();
    expect(deserialize('42')).toBeNull();
    expect(deserialize('{"version":2,"cards":[]}')).toBeNull();
    expect(deserialize('{"version":1,"cards":[{"id":1}]}')).toBeNull();
    expect(
      deserialize('{"version":1,"cards":[{"id":"a","title":"t","notes":"","column":"nope"}]}'),
    ).toBeNull();
  });

  it('initBoard loads persisted state when present', () => {
    localStorage.setItem(STORAGE_KEY, serialize([card('persisted', 'doing')]));
    initBoard();
    expect(idsIn('doing')).toEqual(['persisted']);
  });

  it('initBoard falls back to seed data when storage is empty or corrupt', () => {
    initBoard();
    expect(cardCount.get()).toBeGreaterThan(0);

    localStorage.setItem(STORAGE_KEY, '{broken');
    initBoard();
    expect(loadPersisted()).toBeNull();
    expect(cardCount.get()).toBeGreaterThan(0);
  });
});
