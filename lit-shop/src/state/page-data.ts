/**
 * Per-page server data, seeded from the __DATA__ script block BEFORE any
 * island module is imported (see entry-client.ts). Islands read from here so
 * their first client render — and their behavior — agrees with what the
 * server rendered for THIS request.
 *
 * This module must not import 'lit' (it executes before hydrate-support in
 * dependency order would otherwise matter).
 */
import type { ProductDetail } from '../services/product-api.js';

export interface PageData {
  product?: ProductDetail;
}

let pageData: PageData = {};

export function seedPageData(data: unknown): void {
  if (data && typeof data === 'object') pageData = data as PageData;
}

export function getPageData(): PageData {
  return pageData;
}
