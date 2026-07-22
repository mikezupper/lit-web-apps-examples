/**
 * SSR-safety tests — run in plain Node, no browser, no DOM.
 *
 * What these prove:
 * - Every component constructs and renders on the server (constructor →
 *   willUpdate → render touch no browser APIs).
 * - Every component emits Declarative Shadow DOM the client can hydrate.
 * - `attachInternals()` is shimmed by @lit-labs/ssr-dom-shim, so the
 *   form-associated components (ui-input, ui-select) and the custom-state
 *   users (ui-button) must construct fine on the server — setFormValue /
 *   setValidity / role assignment are inert there. That shim working is
 *   part of what these tests verify.
 *
 * Note on assertions: the SSR renderer emits BOTH `shadowroot` and
 * `shadowrootmode` attributes on the template, so we assert the substring
 * 'shadowrootmode="open"' — never the full '<template shadowrootmode'.
 */
import { describe, it, expect } from 'vitest';
import { html } from 'lit';
import { render } from '@lit-labs/ssr';
import { collectResult } from '@lit-labs/ssr/lib/render-result.js';
import './index.js';

const ssr = (template: Parameters<typeof render>[0]) =>
  collectResult(render(template));

describe('SSR safety', () => {
  it('ui-button renders declaratively with its base part', async () => {
    const out = await ssr(
      html`<ui-button variant="danger" size="lg">Delete</ui-button>`,
    );
    expect(out).toContain('shadowrootmode="open"');
    expect(out).toContain('<button');
    expect(out).toContain('part="base"');
    expect(out).toContain('Delete');
  });

  it('ui-button loading state constructs on the server (ElementInternals shim)', async () => {
    // loading toggles an ElementInternals custom state client-side; on the
    // server it must simply render the spinner markup without crashing.
    const out = await ssr(html`<ui-button loading>Saving</ui-button>`);
    expect(out).toContain('shadowrootmode="open"');
    expect(out).toContain('part="spinner"');
  });

  it('ui-input (form-associated) renders label, control, and slots', async () => {
    const out = await ssr(
      html`<ui-input
        name="email"
        label="Email"
        required
        pattern=".+@.+"
      ></ui-input>`,
    );
    expect(out).toContain('shadowrootmode="open"');
    expect(out).toContain('part="input"');
    expect(out).toContain('<label');
    expect(out).toContain('Email');
    expect(out).toContain('slot name="error"');
  });

  it('ui-select (form-associated) renders trigger and popover listbox', async () => {
    const out = await ssr(
      html`<ui-select name="plan" label="Plan" required>
        <option value="free">Free</option>
      </ui-select>`,
    );
    expect(out).toContain('shadowrootmode="open"');
    expect(out).toContain('part="trigger"');
    expect(out).toContain('role="listbox"');
    expect(out).toContain('popover');
  });

  it('ui-dialog renders a native dialog with slots', async () => {
    const out = await ssr(
      html`<ui-dialog><span slot="header">Hi</span>Body</ui-dialog>`,
    );
    expect(out).toContain('shadowrootmode="open"');
    expect(out).toContain('<dialog');
    expect(out).toContain('part="dialog"');
    expect(out).toContain('slot name="footer"');
  });

  it('ui-card renders all four regions', async () => {
    const out = await ssr(html`<ui-card><p>Body</p></ui-card>`);
    expect(out).toContain('shadowrootmode="open"');
    expect(out).toContain('part="media"');
    expect(out).toContain('part="header"');
    expect(out).toContain('part="body"');
    expect(out).toContain('part="footer"');
  });

  it('a whole form of FACE controls renders server-side', async () => {
    // Native <form> markup + FACE controls in SSR output means the form is
    // real HTML before any JS arrives — progressive enhancement for free.
    const out = await ssr(html`
      <form action="/subscribe" method="post">
        <ui-input name="email" label="Email" required></ui-input>
        <ui-select name="plan" label="Plan"></ui-select>
        <ui-button type="submit">Subscribe</ui-button>
      </form>
    `);
    expect(out).toContain('action="/subscribe"');
    const shadowRoots = out.match(/shadowrootmode="open"/g) ?? [];
    expect(shadowRoots.length).toBeGreaterThanOrEqual(3);
  });
});
