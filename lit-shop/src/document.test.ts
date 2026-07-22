// Security: the __DATA__ block must be script-safe. A product name that
// contains '</script>' (test-only fixture — not in the catalog) must not be
// able to break out of the JSON script element, and must round-trip intact
// through JSON.parse on the client.
import { describe, it, expect } from 'vitest';
import { html } from 'lit';
import { render } from '@lit-labs/ssr';
import { collectResult } from '@lit-labs/ssr/lib/render-result.js';
import { renderDocument, type Assets } from './document.js';
import type { Page } from './routes.js';
import type { ProductDetail } from './services/product-api.js';

const assets: Assets = { scripts: ['/entry-client.js'], styles: ['/styles.css'] };

const evilProduct: ProductDetail = {
  id: 'evil',
  name: 'Pwned</script><script>alert("xss")</script>',
  category: 'desk',
  price: 100,
  blurb: 'malicious \u2028 line \u2029 separators too',
  description: '</SCRIPT is fine, </script> is the attack',
  emoji: '😈',
  hue: 0,
  stock: 1,
  fetchedAt: '2026-01-01T00:00:00.000Z',
};

const page: Page = {
  meta: { title: 'escape test', description: 'x' },
  body: html`<main>irrelevant</main>`,
};

describe('__DATA__ serialization', () => {
  it('never emits a raw </script> inside the data block', async () => {
    const out = await collectResult(
      render(renderDocument(page, '/products/evil', assets, { product: evilProduct })),
    );
    const m = out.match(/<script type="application\/json" id="__DATA__">([\s\S]*?)<\/script>/);
    expect(m, 'the __DATA__ block must terminate cleanly').toBeTruthy();
    const payload = m![1];
    // No breakout: the payload contains zero raw '<' at all.
    expect(payload).not.toContain('</script>');
    expect(payload).not.toContain('<');
    expect(payload).toContain('\\u003c');
    // No raw JS line terminators either.
    expect(payload).not.toMatch(/[\u2028\u2029]/);
    // And the client's JSON.parse recovers the original strings exactly.
    const parsed = JSON.parse(payload) as { product: ProductDetail };
    expect(parsed.product.name).toBe(evilProduct.name);
    expect(parsed.product.blurb).toBe(evilProduct.blurb);
    expect(parsed.product.description).toBe(evilProduct.description);
  });

  it('escapes JSON-LD the same way', async () => {
    const withJsonLd: Page = {
      meta: {
        title: 'x',
        description: 'y',
        jsonLd: { '@type': 'Product', name: evilProduct.name },
      },
      body: html`<main>x</main>`,
    };
    const out = await collectResult(render(renderDocument(withJsonLd, '/', assets)));
    const m = out.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/);
    expect(m).toBeTruthy();
    expect(m![1]).not.toContain('</script>');
    expect(JSON.parse(m![1]).name).toBe(evilProduct.name);
  });
});
