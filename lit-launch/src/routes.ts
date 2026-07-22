import { html, type TemplateResult } from 'lit';
import { docs, getDoc } from './content/docs.js';
// Server-side registration of every element the pages render (global registry).
import './pages/home-page.js';
import './pages/docs-index-page.js';
import './pages/doc-page.js';
import './pages/not-found-page.js';
import './components/theme-toggle.js';
import './components/docs-search.js';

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

export interface Route {
  pattern: string; // '/', '/docs', '/docs/:slug'
  /** Concrete URLs to prerender (SSG param expansion). */
  paths: () => string[];
  page: (params: Record<string, string>) => Page | null;
}

export const routes: Route[] = [
  {
    pattern: '/',
    paths: () => ['/'],
    page: () => ({
      meta: {
        title: 'Lit Launch — framework-free web apps',
        description:
          'A product landing and docs site built with pure Lit web components. Zero JavaScript by default, islands when you need them, no meta-framework.',
        og: { type: 'website' },
        jsonLd: {
          '@context': 'https://schema.org',
          '@type': 'SoftwareApplication',
          name: 'Lit Launch',
          applicationCategory: 'DeveloperApplication',
          operatingSystem: 'Any',
          offers: { '@type': 'Offer', price: '0' },
        },
      },
      body: html`<home-page></home-page>`,
    }),
  },
  {
    pattern: '/docs',
    paths: () => ['/docs'],
    page: () => ({
      meta: {
        title: 'Docs — Lit Launch',
        description: 'Guides for building framework-free web apps with Lit.',
      },
      body: html`<docs-index-page .docs=${docs}></docs-index-page>`,
    }),
  },
  {
    pattern: '/docs/:slug',
    paths: () => docs.map((d) => `/docs/${d.slug}`),
    page: ({ slug }) => {
      const doc = getDoc(slug);
      if (!doc) return null;
      return {
        meta: {
          title: `${doc.title} — Lit Launch Docs`,
          description: doc.description,
          og: { type: 'article' },
        },
        body: html`<doc-page .doc=${doc}></doc-page>`,
      };
    },
  },
];

export const notFound = (): Page => ({
  meta: { title: 'Not found — Lit Launch', description: 'Page not found.' },
  body: html`<not-found-page></not-found-page>`,
});

function matchPattern(pattern: string, path: string): Record<string, string> | null {
  const pp = pattern.split('/').filter(Boolean);
  const sp = path.split('/').filter(Boolean);
  if (pp.length !== sp.length) return null;
  const params: Record<string, string> = {};
  for (let i = 0; i < pp.length; i++) {
    if (pp[i].startsWith(':')) params[pp[i].slice(1)] = decodeURIComponent(sp[i]);
    else if (pp[i] !== sp[i]) return null;
  }
  return params;
}

export function matchRoute(url: URL): Page | null {
  for (const route of routes) {
    const params = matchPattern(route.pattern, url.pathname);
    if (params) return route.page(params);
  }
  return null;
}
