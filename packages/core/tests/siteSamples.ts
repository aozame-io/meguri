/** Small prototypes for the tests of the pages that are built from them. */
import { newLine, newShape } from '../src/file/fresh';
import {
  type Diagram,
  endAt,
  type Line,
  newDiagram,
  newLayer,
  richOf,
  type Shape,
  type Thing,
} from '../src/model';

const layer = newLayer('layer');
export const shape = (
  id: string,
  [x, y, width, height]: readonly [number, number, number, number],
  more: Partial<Shape> = {},
): Shape => ({
  ...newShape('rectangle', layer.id, { x, y, width, height }),
  id,
  ...more,
});
export const screen = (id: string, x: number, more: Partial<Shape> = {}): Shape =>
  shape(id, [x, 0, 200, 300], { container: true, name: id, ...more });
export const button = (id: string, parent: string, y: number, more: Partial<Shape> = {}): Shape =>
  shape(id, [20, y, 160, 40], { parent, text: richOf(id), ...more });
export const leads = (from: string, to: string, more: Partial<Line> = {}): Line => ({
  ...newLine(layer.id, endAt(from), endAt(to), 'straight'),
  id: `${from}-${to}`,
  ...more,
});
export const drawn = (...things: Thing[]): Diagram => {
  const diagram = newDiagram('Shop');
  const [page] = diagram.pages;
  if (page === undefined) throw new Error('no page');
  return { ...diagram, pages: [{ ...page, name: 'Shop', things: [layer, ...things] }] };
};

/** A list, one tea of it, and a question that lies on that. */
export const shop: Diagram = drawn(
  screen('Teas', 0),
  button('Green tea', 'Teas', 40),
  screen('Tea', 300),
  button('Order it', 'Tea', 40),
  button('Teas again', 'Tea', 100),
  shape('Sure?', [600, 0, 160, 120], { container: true, name: 'Sure?' }),
  shape('Yes', [20, 20, 120, 30], { parent: 'Sure?', text: richOf('Yes') }),
  leads('Green tea', 'Tea', { passage: { as: 'push', time: 60 } }),
  leads('Order it', 'Sure?', { passage: { as: 'over', time: 60, side: 'bottom' } }),
  leads('Teas again', 'Teas'),
  leads('Yes', 'Teas', { passage: { as: 'fade', time: 60 } }),
);

/** A cart: a count, a ribbon that may be seen, a greeting that changes at night, and an order that needs something in it. */
const counted = drawn(
  screen('Cart', 0, { box: { x: 0, y: 0, width: 200, height: 420 } }),
  button('More', 'Cart', 10, { deeds: [{ does: 'add', style: 'packs', by: 1 }] }),
  button('Less', 'Cart', 60, { deeds: [{ does: 'add', style: 'packs', by: -1 }] }),
  button('Wrap', 'Cart', 110, { deeds: [{ does: 'turn', style: 'wrapped' }] }),
  button('Night', 'Cart', 160, { deeds: [{ does: 'mode', mode: 'night' }] }),
  button('Order', 'Cart', 210),
  button('Count', 'Cart', 260, { text: richOf('0'), styled: { words: 'packs', fill: 'paper' } }),
  button('Ribbon', 'Cart', 310, { hidden: true, styled: { shown: 'wrapped' } }),
  button('Greeting', 'Cart', 360, { text: richOf('Hello'), styled: { words: 'hello' } }),
  screen('Empty', 300),
  screen('Thanks', 600),
  leads('Order', 'Empty', { id: 'none', when: { style: 'packs', how: 'is', than: 0 } }),
  leads('Order', 'Thanks'),
);
export const cart: Diagram = {
  ...counted,
  styles: {
    texts: [],
    colors: [
      { id: 'paper', name: 'Paper', color: '#ffffff', modes: { night: { color: '#112233' } } },
    ],
    lengths: [{ id: 'packs', name: 'Packs', length: 0 }],
    switches: [{ id: 'wrapped', name: 'As a gift', on: false }],
    words: [
      { id: 'hello', name: 'Hello', words: 'Hello', modes: { night: { words: 'Good night' } } },
    ],
    modes: [{ id: 'night', name: 'Night' }],
  },
};
