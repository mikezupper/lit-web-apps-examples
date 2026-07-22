// SSG: walks the 'ssg' routes and writes static HTML with Declarative Shadow
// DOM into dist/client (on top of the vite client build). Also emits the
// products index (search island + HttpProductApi), sitemap.xml (SSG pages +
// SSR product URLs) and robots.txt. Runs after `vite build` — reads the
// manifest for the hashed entry script.
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { render } from '@lit-labs/ssr';
import { collectResult } from '@lit-labs/ssr/lib/render-result.js';
import { routes, notFound, productPaths, type Page } from '../src/routes.js';
import { productApi } from '../src/services/local-product-api.js';
import { renderDocument, SITE_ORIGIN, type Assets } from '../src/document.js';

const OUT = 'dist/client';

const manifest = JSON.parse(await readFile(join(OUT, '.vite/manifest.json'), 'utf8'));
const entry = manifest['src/entry-client.ts'];
const assets: Assets = {
  scripts: [`/${entry.file}`],
  styles: ['/styles.css', ...(entry.css ?? []).map((f: string) => `/${f}`)],
};

async function writePage(path: string, page: Page, outFile?: string) {
  const html = await collectResult(render(renderDocument(page, path, assets)));
  const file = outFile ?? join(OUT, path, 'index.html');
  await mkdir(dirname(file), { recursive: true });
  await writeFile(file, html);
  console.log(`  ${file}`);
}

console.log('Prerendering (ssg routes):');
const prerendered: string[] = [];
for (const route of routes) {
  if (route.mode !== 'ssg') continue;
  for (const path of route.paths?.() ?? []) {
    const params = matchParams(route.pattern, path);
    const data = route.load ? await route.load(params) : undefined;
    const page = route.page(params, data);
    if (!page) throw new Error(`route ${route.pattern} returned no page for ${path}`);
    await writePage(path, page);
    prerendered.push(path);
  }
}
await writePage('/404', notFound(), join(OUT, '404.html'));

// Products index: the search island's corpus AND HttpProductApi's data source.
await writeFile(
  join(OUT, 'products-index.json'),
  JSON.stringify({
    categories: await productApi.listCategories(),
    products: await productApi.listProducts(),
  }),
);

// Sitemap: SSG pages + per-request SSR product pages (both crawlable).
const sitemapPaths = [...prerendered, ...productPaths()];
await writeFile(
  join(OUT, 'sitemap.xml'),
  `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${sitemapPaths
    .map((p) => `  <url><loc>${SITE_ORIGIN}${p}</loc></url>`)
    .join('\n')}\n</urlset>\n`,
);
await writeFile(
  join(OUT, 'robots.txt'),
  `User-agent: *\nAllow: /\nDisallow: /cart\nDisallow: /checkout\nSitemap: ${SITE_ORIGIN}/sitemap.xml\n`,
);
console.log(
  `Done: ${prerendered.length} pages + 404, sitemap (${sitemapPaths.length} urls), robots, products index.`,
);

function matchParams(pattern: string, path: string): Record<string, string> {
  const pp = pattern.split('/').filter(Boolean);
  const sp = path.split('/').filter(Boolean);
  const params: Record<string, string> = {};
  pp.forEach((seg, i) => {
    if (seg.startsWith(':')) params[seg.slice(1)] = sp[i];
  });
  return params;
}
