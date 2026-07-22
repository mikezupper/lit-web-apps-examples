/**
 * App-level contexts (identity & services — changing data lives in signals).
 * Provided by <shop-shell> on CSR pages; consumed anywhere below it.
 */
import { createContext } from '@lit/context';
import type { ProductApi } from '../services/product-api.js';

export interface Services {
  products: ProductApi;
}

export interface Session {
  user: { name: string; email: string } | null;
}

export const servicesContext = createContext<Services>(Symbol('lit-shop-services'));
export const sessionContext = createContext<Session>(Symbol('lit-shop-session'));
