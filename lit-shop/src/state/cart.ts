/**
 * Cart store — a plain module of signals IS the store (no framework machinery).
 * Persisted to localStorage; loaded lazily so the server render and the
 * client's first (hydration) render both see an empty cart, and the real
 * contents arrive as a normal post-hydration signal update. That makes every
 * island that renders cart state mismatch-proof by construction.
 */
import { signal, computed } from '@lit-labs/signals';

export interface CartItem {
  id: string;
  name: string;
  price: number; // cents
  emoji: string;
  hue: number;
  qty: number;
}

const STORAGE_KEY = 'lit-shop.cart.v1';

export const cartItems = signal<CartItem[]>([]);
/** False until loadCart() has run on the client — gates count display. */
export const cartReady = signal(false);

export const cartCount = computed(() =>
  cartItems.get().reduce((n, item) => n + item.qty, 0),
);
export const cartTotal = computed(() =>
  cartItems.get().reduce((sum, item) => sum + item.price * item.qty, 0),
);

let loaded = false;

const hasStorage = () => typeof localStorage !== 'undefined';

/** Idempotent; safe to call from every island/page that touches the cart. */
export function loadCart(): void {
  if (loaded || !hasStorage()) return;
  loaded = true;
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as unknown;
      if (Array.isArray(parsed)) {
        cartItems.set(
          parsed.filter(
            (i): i is CartItem =>
              !!i && typeof i === 'object' && typeof (i as CartItem).id === 'string' &&
              typeof (i as CartItem).qty === 'number' && (i as CartItem).qty > 0,
          ),
        );
      }
    }
  } catch {
    // Corrupt storage: start clean.
  }
  cartReady.set(true);
}

function persist(): void {
  if (!hasStorage()) return;
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(cartItems.get()));
  } catch {
    // Storage full/blocked — cart still works in memory.
  }
}

export function addToCart(item: Omit<CartItem, 'qty'>, qty = 1): void {
  loadCart();
  const items = cartItems.get();
  const existing = items.find((i) => i.id === item.id);
  cartItems.set(
    existing
      ? items.map((i) => (i.id === item.id ? { ...i, qty: i.qty + qty } : i))
      : [...items, { ...item, qty }],
  );
  persist();
}

export function setQty(id: string, qty: number): void {
  loadCart();
  cartItems.set(
    qty <= 0
      ? cartItems.get().filter((i) => i.id !== id)
      : cartItems.get().map((i) => (i.id === id ? { ...i, qty } : i)),
  );
  persist();
}

export function removeFromCart(id: string): void {
  setQty(id, 0);
}

export function clearCart(): void {
  loadCart();
  cartItems.set([]);
  persist();
}

/** Test hook — resets module state between specs. */
export function resetCartForTests(): void {
  loaded = false;
  cartItems.set([]);
  cartReady.set(false);
}
