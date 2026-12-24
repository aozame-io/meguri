/** The screens of a small shop, for the diagram editor. An app would show its real pages or stories in their place. */
import { readDiagram, type ScreenChoice } from 'meguri/preact';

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
  const screen = add('div', '', 'height:100%;font:24px sans-serif;color:#1c2430;background:#fff');
  screen.append(
    add('p', page.title, 'margin:0;padding:24px;font-weight:bold;color:#fff;background:#23508e'),
    ...page.lines.map((line) =>
      add('p', line, 'margin:24px;padding:24px;background:#eef2f8;border-radius:12px'),
    ),
    add('button', page.next, 'margin:24px;padding:16px 32px;font:inherit'),
  );
  return screen;
}

const node = (id: string, label: string, ...stories: string[]) => ({
  id,
  data: { label, stories: stories.map((story) => ({ id: story })) },
});
const edge = (source: string, target: string, label: string) => ({
  id: `${source}-${target}`,
  source,
  target,
  label,
});
export const shopFlow = await readDiagram(
  JSON.stringify({
    title: 'From shop to order',
    nodes: [
      node('shop', 'Shop', 'shop--default', 'shop--filtered'),
      node('checkout', 'Checkout', 'checkout--default'),
      { id: 'valid', data: { label: 'Valid email?', kind: 'decision' } },
      node('error', 'Checkout with an error', 'checkout--error'),
      node('sent', 'Order sent', 'order--sent'),
    ],
    edges: [
      edge('shop', 'checkout', 'Open the cart'),
      edge('checkout', 'valid', 'Order'),
      edge('valid', 'error', 'No'),
      edge('valid', 'sent', 'Yes'),
    ],
  }),
);
