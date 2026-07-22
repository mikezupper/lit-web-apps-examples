export interface DocSection {
  heading: string;
  body: string;
}

export interface Doc {
  slug: string;
  title: string;
  description: string;
  sections: DocSection[];
}

export const docs: Doc[] = [
  {
    slug: 'getting-started',
    title: 'Getting Started',
    description: 'Scaffold a framework-free Lit app: TypeScript, Vite, and web components with no meta-framework.',
    sections: [
      {
        heading: 'Install',
        body: 'Every Lit Launch page is a standard custom element rendered to static HTML at build time. Clone the starter, run npm install, and npm run dev gives you a server-rendered dev loop with Vite HMR for assets.',
      },
      {
        heading: 'Project shape',
        body: 'One route table drives everything: the dev server renders routes per request, the prerenderer walks the same table at build time, and the sitemap is generated from it. Pages live in src/pages, islands in src/components.',
      },
      {
        heading: 'Ship it',
        body: 'npm run build emits plain HTML with Declarative Shadow DOM plus a tiny island bundle. Serve dist/client from any static host — a CDN, nginx, or a Go or Rust file server. There is no JavaScript runtime in production.',
      },
    ],
  },
  {
    slug: 'rendering-modes',
    title: 'Rendering Modes',
    description: 'SSG, SSR, and CSR from one pipeline: the same components, rendered at build time, request time, or in the browser.',
    sections: [
      {
        heading: 'One pipeline, three modes',
        body: 'Lit SSR renders templates to HTML with Declarative Shadow DOM. Run it at build time over the route table and you have SSG — this site. Run it per request behind Hono and you have streaming SSR. Skip it and you have CSR. Each route declares its mode.',
      },
      {
        heading: 'Zero JavaScript by default',
        body: 'Declarative Shadow DOM is Baseline across all browsers, so prerendered pages paint fully — styles included — before any script loads. Disable JavaScript and this documentation remains completely readable.',
      },
      {
        heading: 'SEO comes from the server shell',
        body: 'Titles, meta descriptions, Open Graph tags, and JSON-LD are emitted by a server-only document template that can render the full HTML document — something normal Lit templates deliberately cannot do.',
      },
    ],
  },
  {
    slug: 'islands',
    title: 'Islands & Lazy Hydration',
    description: 'Interactive islands wake on idle, interaction, or visibility using the defer-hydration community protocol.',
    sections: [
      {
        heading: 'The defer-hydration protocol',
        body: 'An element rendered with the defer-hydration attribute will not hydrate until the attribute is removed. The server stamps it; the client removes it when a wake condition fires. That is the entire islands architecture — no framework required.',
      },
      {
        heading: 'Wake strategies',
        body: 'Each island declares data-hydrate: idle wakes after requestIdleCallback, interact wakes on focus or pointer intent, visible wakes when the island scrolls into view. The theme toggle on this page wakes on idle; the search box wakes the moment you focus it.',
      },
      {
        heading: 'Try it',
        body: 'The search box above is server-rendered HTML until you focus it. On focus, the client imports its module, removes defer-hydration, and Lit hydrates the existing DOM without re-rendering. Anything you typed before hydration is preserved.',
      },
    ],
  },
];

export const getDoc = (slug: string) => docs.find((d) => d.slug === slug);

export interface SearchEntry {
  url: string;
  title: string;
  text: string;
}

/** Flat index consumed by the <docs-search> island. */
export function searchIndex(): SearchEntry[] {
  return docs.flatMap((doc) => [
    { url: `/docs/${doc.slug}`, title: doc.title, text: doc.description },
    ...doc.sections.map((s) => ({
      url: `/docs/${doc.slug}#${s.heading.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`,
      title: `${doc.title} — ${s.heading}`,
      text: s.body,
    })),
  ]);
}
