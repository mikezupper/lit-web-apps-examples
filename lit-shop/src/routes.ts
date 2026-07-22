import { html, type TemplateResult } from 'lit';
import { productApi } from './services/local-product-api.js';
import { catalog, categories } from './data/catalog.js';
import type { Category, Product, ProductDetail } from './services/product-api.js';
// Server-side registration of every element that server-renders (global
// registry). CSR page elements (shop-shell, cart-page, checkout-page,
// shop-input) are deliberately NOT imported: the server must emit them as
// bare, un-upgraded tags so the client renders them from scratch.
import './pages/home-page.js';
import './pages/category-page.js';
import './pages/product-page.js';
import './pages/not-found-page.js';
import './components/product-card.js';
import './components/cart-badge.js';
import './components/shop-search.js';
import './components/add-to-cart.js';

export interface PageMeta {
  title: string;
  description: string;
  og?: Record<string, string>;
  jsonLd?: object;
}

export interface Page {
  meta: PageMeta;
  body: TemplateResult;
}

export type RouteMode = 'ssg' | 'ssr' | 'csr';
type Params = Record<string, string>;

export interface Route {
  /** '/', '/category/:slug', … */
  pattern: string;
  mode: RouteMode;
  /** SSG only: concrete URLs to prerender (param expansion). */
  paths?: () => string[];
  /**
   * ALL async data access happens here, in the route handler — through the
   * services layer, never inside component render (server render is sync).
   */
  load?: (params: Params) => Promise<unknown>;
  page: (params: Params, data: unknown) => Page | null;
}

interface HomeData {
  categories: Category[];
  products: Product[];
}
interface CategoryData {
  category: Category | null;
  products: Product[];
}
interface ProductData {
  product: ProductDetail | null;
}

export const routes: Route[] = [
  {
    pattern: '/',
    mode: 'ssg',
    paths: () => ['/'],
    load: async () => ({
      categories: await productApi.listCategories(),
      products: await productApi.listProducts(),
    }),
    page: (_params, data) => {
      const d = data as HomeData;
      return {
        meta: {
          title: 'lit-shop — goods for people who ship',
          description:
            'A storefront built from pure Lit web components: static product pages, per-request SSR detail pages, and a client-rendered cart — no meta-framework.',
          og: { type: 'website' },
          jsonLd: {
            '@context': 'https://schema.org',
            '@type': 'WebSite',
            name: 'lit-shop',
            description: 'Developer goods storefront built with pure web components.',
          },
        },
        body: html`<home-page .categories=${d.categories} .products=${d.products}></home-page>`,
      };
    },
  },
  {
    pattern: '/category/:slug',
    mode: 'ssg',
    paths: () => categories.map((c) => `/category/${c.slug}`),
    load: async ({ slug }) => ({
      category: await productApi.getCategory(slug),
      products: await productApi.listProducts(slug),
    }),
    page: (_params, data) => {
      const d = data as CategoryData;
      if (!d.category) return null;
      return {
        meta: {
          title: `${d.category.name} — lit-shop`,
          description: `${d.category.tagline} ${d.products.length} products.`,
          og: { type: 'website' },
        },
        body: html`<category-page .category=${d.category} .products=${d.products}></category-page>`,
      };
    },
  },
  {
    pattern: '/products/:id',
    mode: 'ssr',
    load: async ({ id }) => ({ product: await productApi.getProduct(id) }),
    page: (_params, data) => {
      const d = data as ProductData;
      const p = d.product;
      if (!p) return null;
      return {
        meta: {
          title: `${p.name} — lit-shop`,
          description: p.blurb,
          og: {
            type: 'product',
            'price:amount': (p.price / 100).toFixed(2),
            'price:currency': 'USD',
          },
          jsonLd: {
            '@context': 'https://schema.org',
            '@type': 'Product',
            name: p.name,
            description: p.description,
            sku: p.id,
            offers: {
              '@type': 'Offer',
              price: (p.price / 100).toFixed(2),
              priceCurrency: 'USD',
              availability: p.stock > 0
                ? 'https://schema.org/InStock'
                : 'https://schema.org/OutOfStock',
            },
          },
        },
        // The add-to-cart island is SLOTTED → it sits in document light DOM,
        // reachable by entry-client's querySelectorAll without shadow walking.
        body: html`
          <product-page .product=${p}>
            <add-to-cart
              slot="actions"
              defer-hydration
              data-hydrate="interact"
              ?soldout=${p.stock === 0}
            ></add-to-cart>
          </product-page>
        `,
      };
    },
  },
  {
    pattern: '/cart',
    mode: 'csr',
    page: () => ({
      meta: {
        title: 'Your cart — lit-shop',
        description: 'Review the items in your lit-shop cart.',
      },
      // shop-shell/cart-page are NOT registered on the server: this renders
      // as bare tags, and the browser builds the page entirely client-side.
      body: html`<shop-shell><cart-page></cart-page></shop-shell>`,
    }),
  },
  {
    pattern: '/checkout',
    mode: 'csr',
    page: () => ({
      meta: {
        title: 'Checkout — lit-shop',
        description: 'Complete your lit-shop order.',
      },
      body: html`<shop-shell><checkout-page></checkout-page></shop-shell>`,
    }),
  },
];

export const notFound = (): Page => ({
  meta: { title: 'Not found — lit-shop', description: 'Page not found.' },
  body: html`<not-found-page></not-found-page>`,
});

/** All product URLs — used for the sitemap (SSR pages are crawlable too). */
export const productPaths = (): string[] => catalog.map((p) => `/products/${p.id}`);

function matchPattern(pattern: string, path: string): Params | null {
  const pp = pattern.split('/').filter(Boolean);
  const sp = path.split('/').filter(Boolean);
  if (pp.length !== sp.length) return null;
  const params: Params = {};
  for (let i = 0; i < pp.length; i++) {
    if (pp[i].startsWith(':')) params[pp[i].slice(1)] = decodeURIComponent(sp[i]);
    else if (pp[i] !== sp[i]) return null;
  }
  return params;
}

export function matchRoute(url: URL): { route: Route; params: Params } | null {
  const path = url.pathname !== '/' ? url.pathname.replace(/\/+$/, '') : '/';
  for (const route of routes) {
    const params = matchPattern(route.pattern, path);
    if (params) return { route, params };
  }
  return null;
}

export interface Resolved {
  page: Page;
  /** Serialized into __DATA__ for ssr routes only. */
  data?: unknown;
  status: number;
}

/** Shared by the server, the prerenderer’s 404, and the SSR tests. */
export async function resolve(url: URL): Promise<Resolved> {
  const match = matchRoute(url);
  if (!match) return { page: notFound(), status: 404 };
  const data = match.route.load ? await match.route.load(match.params) : undefined;
  const page = match.route.page(match.params, data);
  if (!page) return { page: notFound(), status: 404 };
  return {
    page,
    data: match.route.mode === 'ssr' ? data : undefined,
    status: 200,
  };
}
