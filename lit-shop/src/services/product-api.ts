/**
 * The services boundary. ALL data access goes through this interface —
 * server route handlers use the in-process LocalProductApi; the browser uses
 * HttpProductApi. Swapping the storefront onto a Rust/Go backend means
 * writing one more implementation of this interface; no component changes.
 */

export interface Category {
  slug: string;
  name: string;
  tagline: string;
}

/** Public, listing-safe product shape (also the shape of /products-index.json). */
export interface Product {
  id: string;
  name: string;
  category: string;
  /** Price in cents — integers only, no floating-point money. */
  price: number;
  blurb: string;
  emoji: string;
  /** oklch hue used for the product tile artwork. */
  hue: number;
}

/** Per-request detail shape: stock and price may vary per fetch. */
export interface ProductDetail extends Product {
  description: string;
  stock: number;
  fetchedAt: string;
}

export interface ProductApi {
  listCategories(): Promise<Category[]>;
  getCategory(slug: string): Promise<Category | null>;
  listProducts(category?: string): Promise<Product[]>;
  getProduct(id: string): Promise<ProductDetail | null>;
}
