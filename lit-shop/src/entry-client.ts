// ORDER IS LOAD-BEARING: hydrate-support patches LitElement and must execute
// before any module that imports 'lit'. It is the only lit-adjacent static
// import here — islands and CSR pages load lazily, so SSG/SSR pages ship a
// tiny boot script and nothing else.
import '@lit-labs/ssr-client/lit-element-hydrate-support.js';
// page-data does NOT import lit — safe to import statically.
import { seedPageData } from './state/page-data.js';

// 1. Seed per-page server data BEFORE any island module is imported, so
//    islands' first (hydration) render and behavior match the server's.
const dataEl = document.getElementById('__DATA__');
if (dataEl?.textContent) {
  try {
    seedPageData(JSON.parse(dataEl.textContent));
  } catch {
    // Malformed payload — islands fall back to inert behavior.
  }
}

// 2. Wake defer-hydration islands. They sit in document-level light DOM
//    (header + slotted content), so querySelectorAll finds them all.
type Loader = () => Promise<unknown>;

const islands: Record<string, Loader> = {
  'CART-BADGE': () => import('./components/cart-badge.js'),
  'SHOP-SEARCH': () => import('./components/shop-search.js'),
  'ADD-TO-CART': () => import('./components/add-to-cart.js'),
};

async function wake(el: Element) {
  const load = islands[el.tagName];
  if (!load) return;
  await load(); // define the element (upgrades in place, hydration deferred)
  el.removeAttribute('defer-hydration'); // → Lit hydrates the existing DOM
}

const INTERACT_EVENTS = ['pointerenter', 'focusin', 'touchstart'] as const;

for (const el of document.querySelectorAll('[defer-hydration]')) {
  const strategy = el.getAttribute('data-hydrate') ?? 'idle';

  if (strategy === 'interact') {
    const onIntent = () => {
      for (const type of INTERACT_EVENTS) el.removeEventListener(type, onIntent);
      void wake(el);
    };
    for (const type of INTERACT_EVENTS) {
      el.addEventListener(type, onIntent, { once: true, passive: true });
    }
  } else if (strategy === 'visible') {
    const io = new IntersectionObserver((entries) => {
      if (entries.some((e) => e.isIntersecting)) {
        io.disconnect();
        void wake(el);
      }
    });
    io.observe(el);
  } else {
    // 'idle' (default)
    const idle = globalThis.requestIdleCallback ?? ((cb: () => void) => setTimeout(cb, 200));
    idle(() => void wake(el));
  }
}

// 3. CSR routes: the server sent bare tags; define their modules now.
const csrPages: Record<string, Loader[]> = {
  '/cart': [
    () => import('./components/shop-shell.js'),
    () => import('./pages/cart-page.js'),
  ],
  '/checkout': [
    () => import('./components/shop-shell.js'),
    () => import('./pages/checkout-page.js'),
  ],
};

const path = location.pathname !== '/' ? location.pathname.replace(/\/+$/, '') : '/';
for (const load of csrPages[path] ?? []) void load();
