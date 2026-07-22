/**
 * Browser-side ProductApi implementation. Reads the build-generated
 * /products-index.json (the same file the search island uses) — components
 * consuming the servicesContext never know or care which implementation
 * they're talking to.
 */
import type { Category, Product, ProductApi, ProductDetail } from './product-api.js';

export class HttpProductApi implements ProductApi {
  #index?: Promise<{ categories: Category[]; products: Product[] }>;

  #load() {
    this.#index ??= fetch('/products-index.json').then(
      (r) => r.json() as Promise<{ categories: Category[]; products: Product[] }>,
    );
    return this.#index;
  }

  async listCategories(): Promise<Category[]> {
    return (await this.#load()).categories;
  }

  async getCategory(slug: string): Promise<Category | null> {
    return (await this.#load()).categories.find((c) => c.slug === slug) ?? null;
  }

  async listProducts(category?: string): Promise<Product[]> {
    const { products } = await this.#load();
    return category ? products.filter((p) => p.category === category) : products;
  }

  async getProduct(id: string): Promise<ProductDetail | null> {
    const p = (await this.#load()).products.find((x) => x.id === id);
    if (!p) return null;
    // The static index carries no live stock; per-request detail is the SSR
    // route's job. Client-side callers use this only for listings.
    return { ...p, description: '', stock: 1, fetchedAt: new Date().toISOString() };
  }
}
