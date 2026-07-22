/**
 * The typed local catalog — the "database" behind LocalProductApi.
 * Server-only in practice: nothing in the client bundle imports this module;
 * the browser sees this data only via /products-index.json and __DATA__.
 */
import type { Category, Product } from '../services/product-api.js';

export interface CatalogEntry extends Product {
  description: string;
  baseStock: number;
}

export const categories: Category[] = [
  {
    slug: 'desk',
    name: 'Desk & Studio',
    tagline: 'Hardware for the surface where the work happens.',
  },
  {
    slug: 'apparel',
    name: 'Apparel',
    tagline: 'Wear the platform. Standards never go out of style.',
  },
];

export const catalog: CatalogEntry[] = [
  {
    id: 'quiet-clack-keyboard',
    name: 'Quiet Clack Keyboard',
    category: 'desk',
    price: 12900,
    blurb: 'Low-profile mechanical board tuned for open offices.',
    description:
      'A 75% mechanical keyboard with dampened tactile switches: all the feedback, a fraction of the noise. Hot-swappable sockets, PBT keycaps, and a braided USB-C cable in the box.',
    emoji: '⌨️',
    hue: 250,
    baseStock: 14,
  },
  {
    id: 'focus-lamp',
    name: 'Focus Lamp',
    category: 'desk',
    price: 6400,
    blurb: 'Asymmetric task light that keeps glare off your screen.',
    description:
      'An asymmetric-beam desk lamp that lights the desk, not the display. Stepless dimming from 2700K to 5000K and a memory of your last setting.',
    emoji: '💡',
    hue: 85,
    baseStock: 22,
  },
  {
    id: 'cable-tamer-kit',
    name: 'Cable Tamer Kit',
    category: 'desk',
    price: 2400,
    blurb: 'Magnetic channels and clips that end desk spaghetti.',
    description:
      'Twelve magnetic cable channels, eight adhesive clips, and a roll of hook-and-loop wrap. Your future self, reaching behind the monitor, says thanks.',
    emoji: '🧵',
    hue: 20,
    baseStock: 40,
  },
  {
    id: 'deskpad-xl',
    name: 'Deskpad XL',
    category: 'desk',
    price: 3900,
    blurb: '90×40 cm micro-weave pad with a stitched edge.',
    description:
      'A full-width micro-weave deskpad that gives mouse, keyboard, and coffee cup one continuous surface. Water-resistant coating, non-slip base, stitched edges.',
    emoji: '🖥️',
    hue: 145,
    baseStock: 31,
  },
  {
    id: 'pixel-mug',
    name: 'Pixel Mug',
    category: 'desk',
    price: 1800,
    blurb: 'Double-walled ceramic, 350 ml, keeps its cool. And heat.',
    description:
      'A double-walled ceramic mug with a subtle pixel-grid glaze. Holds 350 ml of whatever keeps your dev server running.',
    emoji: '☕',
    hue: 55,
    baseStock: 48,
  },
  {
    id: 'monitor-riser',
    name: 'Monitor Riser',
    category: 'desk',
    price: 5400,
    blurb: 'Solid oak riser with a cork cable shelf underneath.',
    description:
      'Raises your display 10 cm on solid oak and hides a cork-lined shelf for hubs and drives beneath it. Supports up to 30 kg.',
    emoji: '🗄️',
    hue: 70,
    baseStock: 9,
  },
  {
    id: 'shadow-dom-hoodie',
    name: 'Shadow DOM Hoodie',
    category: 'apparel',
    price: 6800,
    blurb: 'Heavyweight hoodie. Fully encapsulated. Styles don’t leak.',
    description:
      'A 420 gsm brushed-fleece hoodie in near-black. The embroidery reads “scoped by default”. Nothing bleeds in, nothing bleeds out.',
    emoji: '🧥',
    hue: 285,
    baseStock: 18,
  },
  {
    id: 'signals-tee',
    name: 'Signals Tee',
    category: 'apparel',
    price: 3200,
    blurb: 'Organic cotton tee. Fine-grained reactivity included.',
    description:
      'A midweight organic-cotton tee with a minimal waveform print. Updates only what changed: your look.',
    emoji: '👕',
    hue: 200,
    baseStock: 27,
  },
  {
    id: 'hydration-cap',
    name: 'Hydration Cap',
    category: 'apparel',
    price: 2800,
    blurb: 'Six-panel cap. Wakes up only when you interact with it.',
    description:
      'A structured six-panel cap with an adjustable brass clasp. Defers everything until needed — just like your islands.',
    emoji: '🧢',
    hue: 320,
    baseStock: 33,
  },
  {
    id: 'island-socks',
    name: 'Island Socks',
    category: 'apparel',
    price: 1400,
    blurb: 'Two independent islands of comfort. Ship in pairs.',
    description:
      'Combed-cotton crew socks with a tiny island motif at the cuff. Sold as a pair; hydrate independently.',
    emoji: '🧦',
    hue: 165,
    baseStock: 52,
  },
  {
    id: 'template-literal-beanie',
    name: 'Template Literal Beanie',
    category: 'apparel',
    price: 2600,
    blurb: 'Ribbed merino beanie. Interpolates with any outfit.',
    description:
      'A ribbed merino-blend beanie with a subtle backtick embroidery. Parsed once, worn everywhere.',
    emoji: '🧶',
    hue: 10,
    baseStock: 21,
  },
  {
    id: 'custom-element-crewneck',
    name: 'Custom Element Crewneck',
    category: 'apparel',
    price: 5600,
    blurb: 'French-terry crewneck that upgrades in place.',
    description:
      'A relaxed-fit French-terry crewneck. Registered once, recognized everywhere — works with every wardrobe already in the document.',
    emoji: '👚',
    hue: 230,
    baseStock: 16,
  },
];
