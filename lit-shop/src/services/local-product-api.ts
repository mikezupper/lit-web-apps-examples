/**
 * In-process ProductApi over the typed local catalog. Used by server route
 * handlers (SSR/SSG) and the prerenderer. A Rust/Go service would replace
 * this class only — the interface (and every caller) stays put.
 */
import type { Category, Product, ProductApi, ProductDetail } from './product-api.js';
import { catalog, categories, type CatalogEntry } from '../data/catalog.js';

const toProduct = ({ description: _d, baseStock: _s, ...pub }: CatalogEntry): Product => pub;

/** Per-request stock wobble: deterministic within a minute, varies over time. */
const liveStock = (entry: CatalogEntry): number => {
  const minute = Math.floor(Date.now() / 60_000);
  let h = minute ^ entry.id.length;
  for (let i = 0; i < entry.id.length; i++) h = (h * 31 + entry.id.charCodeAt(i)) | 0;
  return Math.max(0, entry.baseStock - (Math.abs(h) % 4));
};

export class LocalProductApi implements ProductApi {
  async listCategories(): Promise<Category[]> {
    return categories;
  }

  async getCategory(slug: string): Promise<Category | null> {
    return categories.find((c) => c.slug === slug) ?? null;
  }

  async listProducts(category?: string): Promise<Product[]> {
    const entries = category ? catalog.filter((p) => p.category === category) : catalog;
    return entries.map(toProduct);
  }

  async getProduct(id: string): Promise<ProductDetail | null> {
    const entry = catalog.find((p) => p.id === id);
    if (!entry) return null;
    return {
      ...toProduct(entry),
      description: entry.description,
      stock: liveStock(entry),
      fetchedAt: new Date().toISOString(),
    };
  }
}

/** Module singleton for server-side callers. */
export const productApi: ProductApi = new LocalProductApi();
