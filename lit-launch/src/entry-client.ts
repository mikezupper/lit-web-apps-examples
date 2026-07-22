// ORDER IS LOAD-BEARING: hydrate-support patches LitElement and must execute
// before any module that imports 'lit'. It is the ONLY static import here —
// island definitions load lazily, so content pages ship zero component JS.
import '@lit-labs/ssr-client/lit-element-hydrate-support.js';

type Loader = () => Promise<unknown>;

const islands: Record<string, Loader> = {
  'THEME-TOGGLE': () => import('./components/theme-toggle.js'),
  'DOCS-SEARCH': () => import('./components/docs-search.js'),
};

async function wake(el: Element) {
  const load = islands[el.tagName];
  if (!load) return;
  await load(); // define the element (it upgrades in place, hydration deferred)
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
