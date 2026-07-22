// Cart store logic tests — plain Node with a mocked localStorage.
import { describe, it, expect, beforeEach } from 'vitest';
import {
  addToCart,
  cartCount,
  cartItems,
  cartReady,
  cartTotal,
  clearCart,
  loadCart,
  removeFromCart,
  resetCartForTests,
  setQty,
} from './cart.js';

const STORAGE_KEY = 'lit-shop.cart.v1';

function mockLocalStorage() {
  const store = new Map<string, string>();
  const stub = {
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => void store.set(k, String(v)),
    removeItem: (k: string) => void store.delete(k),
    clear: () => store.clear(),
    key: (i: number) => [...store.keys()][i] ?? null,
    get length() {
      return store.size;
    },
  };
  Object.defineProperty(globalThis, 'localStorage', {
    value: stub,
    configurable: true,
    writable: true,
  });
  return store;
}

const mug = { id: 'pixel-mug', name: 'Pixel Mug', price: 1800, emoji: '☕', hue: 55 };
const tee = { id: 'signals-tee', name: 'Signals Tee', price: 3200, emoji: '👕', hue: 200 };

describe('cart store', () => {
  let store: Map<string, string>;

  beforeEach(() => {
    store = mockLocalStorage();
    resetCartForTests();
  });

  it('starts empty and not ready (matches the server render)', () => {
    expect(cartItems.get()).toEqual([]);
    expect(cartCount.get()).toBe(0);
    expect(cartReady.get()).toBe(false);
  });

  it('adds items, merges duplicates, and derives count/total', () => {
    addToCart(mug);
    addToCart(tee, 2);
    addToCart(mug); // merge into existing line
    expect(cartItems.get()).toHaveLength(2);
    expect(cartCount.get()).toBe(4);
    expect(cartTotal.get()).toBe(2 * 1800 + 2 * 3200);
  });

  it('setQty updates a line and removes it at zero', () => {
    addToCart(mug);
    setQty('pixel-mug', 5);
    expect(cartCount.get()).toBe(5);
    setQty('pixel-mug', 0);
    expect(cartItems.get()).toEqual([]);
  });

  it('removeFromCart drops only the targeted line', () => {
    addToCart(mug);
    addToCart(tee);
    removeFromCart('pixel-mug');
    expect(cartItems.get().map((i) => i.id)).toEqual(['signals-tee']);
  });

  it('persists to localStorage on every mutation', () => {
    addToCart(mug, 3);
    const raw = store.get(STORAGE_KEY);
    expect(raw).toBeTruthy();
    expect(JSON.parse(raw!)).toEqual([{ ...mug, qty: 3 }]);
  });

  it('loadCart restores persisted items and flips cartReady', () => {
    store.set(STORAGE_KEY, JSON.stringify([{ ...tee, qty: 2 }]));
    loadCart();
    expect(cartReady.get()).toBe(true);
    expect(cartCount.get()).toBe(2);
    expect(cartTotal.get()).toBe(6400);
  });

  it('loadCart is idempotent', () => {
    store.set(STORAGE_KEY, JSON.stringify([{ ...mug, qty: 1 }]));
    loadCart();
    addToCart(tee);
    loadCart(); // must not re-read storage and clobber in-memory state
    expect(cartItems.get()).toHaveLength(2);
  });

  it('survives corrupt storage', () => {
    store.set(STORAGE_KEY, '{not json');
    loadCart();
    expect(cartItems.get()).toEqual([]);
    expect(cartReady.get()).toBe(true);
  });

  it('filters malformed entries out of storage', () => {
    store.set(STORAGE_KEY, JSON.stringify([{ ...mug, qty: 1 }, { bogus: true }, null, { ...tee, qty: -2 }]));
    loadCart();
    expect(cartItems.get().map((i) => i.id)).toEqual(['pixel-mug']);
  });

  it('clearCart empties the store and the persisted copy', () => {
    addToCart(mug);
    clearCart();
    expect(cartItems.get()).toEqual([]);
    expect(JSON.parse(store.get(STORAGE_KEY)!)).toEqual([]);
  });
});
