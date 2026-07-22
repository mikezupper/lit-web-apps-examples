// SSG: walks the route table and writes static HTML with Declarative Shadow
// DOM into dist/client (on top of the vite client build). Runs after
// `vite build` — reads the manifest for the hashed entry script.
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { render } from '@lit-labs/ssr';
import { collectResult } from '@lit-labs/ssr/lib/render-result.js';
import { routes, notFound, type Page } from '../src/routes.js';
import { searchIndex } from '../src/content/docs.js';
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

console.log('Prerendering:');
const prerendered: string[] = [];
for (const route of routes) {
  for (const path of route.paths()) {
    const params = matchParams(route.pattern, path);
    const page = route.page(params);
    if (!page) throw new Error(`route ${route.pattern} returned no page for ${path}`);
    await writePage(path, page);
    prerendered.push(path);
  }
}
await writePage('/404', notFound(), join(OUT, '404.html'));

await writeFile(join(OUT, 'search-index.json'), JSON.stringify(searchIndex()));
await writeFile(
  join(OUT, 'sitemap.xml'),
  `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${prerendered
    .map((p) => `  <url><loc>${SITE_ORIGIN}${p}</loc></url>`)
    .join('\n')}\n</urlset>\n`,
);
await writeFile(join(OUT, 'robots.txt'), `User-agent: *\nAllow: /\nSitemap: ${SITE_ORIGIN}/sitemap.xml\n`);
console.log(`Done: ${prerendered.length} pages + 404, sitemap, robots, search index.`);

function matchParams(pattern: string, path: string): Record<string, string> {
  const pp = pattern.split('/').filter(Boolean);
  const sp = path.split('/').filter(Boolean);
  const params: Record<string, string> = {};
  pp.forEach((seg, i) => {
    if (seg.startsWith(':')) params[seg.slice(1)] = sp[i];
  });
  return params;
}
