/** The screens of a small shop, for the diagram editor. An app would show its real pages or stories in their place. */
import {
  readDiagram,
  type Comment,
  type Diagram,
  type Page,
  type ScreenChoice,
  type Thing,
  ThingId,
  sure,
  CommentId,
} from 'meguri/preact';

const PAGES: Readonly<Record<string, { title: string; lines: readonly string[]; next: string }>> = {
  'shop--default': { title: 'Shop', lines: ['Dark roast', 'Light roast', 'Decaf'], next: 'Cart' },
  'shop--filtered': { title: 'Shop: dark', lines: ['Dark roast'], next: 'Cart' },
  'checkout--default': { title: 'Checkout', lines: ['Name', 'Email', 'Address'], next: 'Order' },
  'checkout--error': { title: 'Checkout', lines: ['Name', 'The email has no @'], next: 'Order' },
  'order--sent': { title: 'Thank you', lines: ['Your order is on its way.'], next: 'Back' },
};

export const screenList: readonly ScreenChoice[] = [
  { name: 'shop--default', title: 'Shop', group: 'Shop' },
  { name: 'shop--filtered', title: 'Shop, filtered', group: 'Shop' },
  { name: 'checkout--default', title: 'Checkout', group: 'Checkout' },
  { name: 'checkout--error', title: 'Checkout with an error', group: 'Checkout' },
  { name: 'order--sent', title: 'Order sent', group: 'Order' },
];

const add = (tag: string, text: string, style: string): HTMLElement =>
  Object.assign(document.createElement(tag), { textContent: text, style });
/** The name comes from the file, so it is looked up here, and nothing is shown for one that is not known. */
export function screens(name: string): HTMLElement | undefined {
  const page = PAGES[name];
  if (page === undefined) return undefined;
  const screen = add(
    'div',
    '',
    'position:relative;height:100%;font:24px sans-serif;color:#1c2430;background:#fff',
  );
  screen.append(
    add('p', page.title, 'margin:0;padding:24px;font-weight:bold;color:#fff;background:#23508e'),
    ...page.lines.map((line) =>
      add('p', line, 'margin:24px;padding:24px;background:#eef2f8;border-radius:12px'),
    ),
    add(
      'button',
      page.next,
      'position:absolute;left:24px;bottom:24px;width:342px;height:64px;font:inherit',
    ),
  );
  return screen;
}

const node = (id: string, label: string, ...stories: string[]) => ({
  id,
  data: { label, stories: stories.map((story) => ({ id: story })) },
});
const edge = (source: string, target: string, label: string, ...scenarios: string[]) => ({
  id: `${source}-${target}`,
  source,
  target,
  label,
  data: { scenarios },
});
const flow = await readDiagram(
  JSON.stringify({
    title: 'From shop to order',
    scenarios: [
      { id: 'order', label: 'Order coffee' },
      { id: 'typo', label: 'Mistype the email' },
    ],
    nodes: [
      node('shop', 'Shop', 'shop--default', 'shop--filtered'),
      node('checkout', 'Checkout', 'checkout--default'),
      { id: 'valid', data: { label: 'Valid email?', kind: 'decision' } },
      node('error', 'Checkout with an error', 'checkout--error'),
      node('sent', 'Order sent', 'order--sent'),
    ],
    edges: [
      edge('shop', 'checkout', 'Open the cart', 'order', 'typo'),
      edge('checkout', 'valid', 'Order', 'order', 'typo'),
      edge('valid', 'error', 'No', 'typo'),
      edge('valid', 'sent', 'Yes', 'order'),
    ],
  }),
);

/** Marks the button at the end of the screen of the shop, and lets the line to the next screen begin there. */
function marked(things: readonly Thing[]): readonly Thing[] {
  const shop = things.find((thing) => thing.id === 'shop');
  if (shop?.kind !== 'shape') return things;
  const button: Thing = {
    ...shop,
    id: sure(ThingId, 'cart-button'),
    data: undefined,
    text: [],
    box: { x: shop.box.x + 24, y: shop.box.y + 632, width: 342, height: 64 },
    look: { ...shop.look, fill: undefined, stroke: '#c0303d', strokeWidth: 4, dash: [4, 3] },
  };
  const fromButton = (thing: Thing): Thing =>
    thing.kind === 'line' && thing.id === 'shop-checkout'
      ? { ...thing, from: { ...thing.from, thing: button.id } }
      : thing;
  return [...things.map(fromButton), button];
}
const withMark = (page: Page): Page => ({ ...page, things: marked(page.things) });
export const shopFlow: Diagram = { ...flow, pages: flow.pages.map(withMark) };

const COMMENTS: readonly Comment[] = [
  {
    id: sure(CommentId, 'button'),
    by: 'Ken',
    at: '2026-12-01T09:00:00.000Z',
    text: 'The button says “Cart”, and the line says “Open the cart”. Which one is it?',
    on: sure(ThingId, 'cart-button'),
    place: { x: 1, y: 0 },
    replies: [
      {
        id: sure(CommentId, 'answer'),
        by: 'Mika',
        at: '2026-12-02T09:00:00.000Z',
        text: '“Open the cart”.',
      },
    ],
  },
  {
    id: sure(CommentId, 'email'),
    by: 'Mika',
    at: '2026-12-01T09:00:00.000Z',
    text: 'Could this be checked while the reader types?',
    on: sure(ThingId, 'valid'),
    place: { x: 0.5, y: 0 },
    replies: [],
  },
];
const withComments = (page: Page): Page => ({ ...page, comments: COMMENTS });
export const reviewed: Diagram = { ...shopFlow, pages: shopFlow.pages.map(withComments) };
