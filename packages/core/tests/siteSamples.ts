/** Small prototypes for the tests of the pages that are built from them. */
import { type Color, ModeId, StyleId, type ThingId, sure } from '../src/brands';
import type { Component } from '../src/component';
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
import { thingId } from './ids';

const layer = newLayer(thingId('layer'));
export const shape = (
  id: ThingId,
  [x, y, width, height]: readonly [number, number, number, number],
  more: Partial<Shape> = {},
): Shape => ({
  ...newShape('rectangle', layer.id, { x, y, width, height }),
  id,
  ...more,
});
export const screen = (id: string, x: number, more: Partial<Shape> = {}): Shape =>
  shape(thingId(id), [x, 0, 200, 300], { container: true, name: id, ...more });
export const button = (id: string, parent: ThingId, y: number, more: Partial<Shape> = {}): Shape =>
  shape(thingId(id), [20, y, 160, 40], { parent, text: richOf(id), ...more });
export const leads = (from: string, to: string, more: Partial<Line> = {}): Line => ({
  ...newLine(layer.id, endAt(thingId(from)), endAt(thingId(to)), 'straight'),
  id: thingId(`${from}-${to}`),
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
  button('Green tea', thingId('Teas'), 40),
  screen('Tea', 300),
  button('Order it', thingId('Tea'), 40),
  button('Teas again', thingId('Tea'), 100),
  shape(thingId('Sure?'), [600, 0, 160, 120], { container: true, name: 'Sure?' }),
  shape(thingId('Yes'), [20, 20, 120, 30], {
    parent: thingId('Sure?'),
    text: richOf('Yes'),
  }),
  leads('Green tea', 'Tea', { passage: { as: 'push', time: 60 } }),
  leads('Order it', 'Sure?', { passage: { as: 'over', time: 60, side: 'bottom' } }),
  leads('Teas again', 'Teas'),
  leads('Yes', 'Teas', { passage: { as: 'fade', time: 60 } }),
);

/** A cart: a count, a ribbon that may be seen, a greeting that changes at night, and an order that needs something in it. */
const counted = drawn(
  screen('Cart', 0, { box: { x: 0, y: 0, width: 200, height: 420 } }),
  button('More', thingId('Cart'), 10, {
    deeds: [{ does: 'add', style: sure(StyleId, 'packs'), by: 1 }],
  }),
  button('Less', thingId('Cart'), 60, {
    deeds: [{ does: 'add', style: sure(StyleId, 'packs'), by: -1 }],
  }),
  button('Wrap', thingId('Cart'), 110, {
    deeds: [{ does: 'turn', style: sure(StyleId, 'wrapped') }],
  }),
  button('Night', thingId('Cart'), 160, { deeds: [{ does: 'mode', mode: sure(ModeId, 'night') }] }),
  button('Order', thingId('Cart'), 210),
  button('Count', thingId('Cart'), 260, {
    text: richOf('0'),
    styled: { words: sure(StyleId, 'packs'), fill: sure(StyleId, 'paper') },
  }),
  button('Ribbon', thingId('Cart'), 310, {
    hidden: true,
    styled: { shown: sure(StyleId, 'wrapped') },
  }),
  button('Greeting', thingId('Cart'), 360, {
    text: richOf('Hello'),
    styled: { words: sure(StyleId, 'hello') },
  }),
  screen('Empty', 300),
  screen('Thanks', 600),
  leads('Order', 'Empty', {
    id: thingId('none'),
    when: { style: sure(StyleId, 'packs'), how: 'is', than: 0 },
  }),
  leads('Order', 'Thanks'),
);
export const cart: Diagram = {
  ...counted,
  styles: {
    texts: [],
    colors: [
      {
        id: sure(StyleId, 'paper'),
        name: 'Paper',
        color: '#ffffff',
        modes: { [sure(ModeId, 'night')]: { color: '#112233' } },
      },
    ],
    lengths: [{ id: sure(StyleId, 'packs'), name: 'Packs', length: 0 }],
    switches: [{ id: sure(StyleId, 'wrapped'), name: 'As a gift', on: false }],
    words: [
      {
        id: sure(StyleId, 'hello'),
        name: 'Hello',
        words: 'Hello',
        modes: { [sure(ModeId, 'night')]: { words: 'Good night' } },
      },
    ],
    modes: [{ id: sure(ModeId, 'night'), name: 'Night' }],
  },
};

const variant = (id: string, y: number, fill: Color, more: Partial<Shape>): Shape =>
  shape(thingId(id), [-300, y, 60, 30], {
    look: { ...newShape('rectangle', layer.id, { x: 0, y: 0, width: 1, height: 1 }).look, fill },
    ...more,
  });
const named = (name: string, kind: string, more: Partial<Component> = {}): Partial<Shape> => ({
  component: { name, set: thingId(name), kind, ...more },
});
const copy = (id: ThingId, of: Shape, more: Partial<Shape>): Shape => ({
  ...of,
  component: undefined,
  id,
  copyOf: of.id,
  ...more,
});
const off = variant(
  'off',
  0,
  '#aaaaaa',
  named('Switch', 'Off', { press: thingId('on'), hover: thingId('near') }),
);
const on = variant('on', 40, '#00ff00', named('Switch', 'On', { press: thingId('off') }));
const near = variant('near', 80, '#bbbbbb', named('Switch', 'Near'));
const calm = variant('calm', 200, '#ffffff', {
  ...named('Card', 'Calm', { hover: thingId('lit') }),
  container: true,
  box: { x: -300, y: 200, width: 160, height: 80 },
});
const lit = {
  ...calm,
  ...named('Card', 'Lit'),
  id: thingId('lit'),
  box: { ...calm.box, y: 300 },
};
const inCalm = copy(thingId('in calm'), off, {
  parent: thingId('calm'),
  role: thingId('switch'),
  box: { x: 10, y: 10, width: 60, height: 30 },
});
/** A switch by itself, one in a card that the pointer lights, and one that also leads on. */
export const switches: Diagram = drawn(
  off,
  on,
  near,
  calm,
  inCalm,
  { ...lit, look: { ...calm.look, fill: '#ffee88' } },
  { ...inCalm, id: thingId('in lit'), parent: thingId('lit') },
  screen('Home', 0),
  copy(thingId('alone'), off, {
    parent: thingId('Home'),
    box: { x: 20, y: 20, width: 60, height: 30 },
  }),
  copy(thingId('card'), calm, {
    parent: thingId('Home'),
    box: { x: 20, y: 80, width: 160, height: 80 },
  }),
  copy(thingId('in card'), inCalm, { parent: thingId('card') }),
  copy(thingId('way'), on, {
    parent: thingId('Home'),
    box: { x: 20, y: 200, width: 60, height: 30 },
  }),
  screen('Next', 300),
  leads('way', 'Next'),
);

/** A sign-in that leads two ways, as somebody says who presses it. */
export const signIn: Diagram = drawn(
  screen('Login', 0),
  button('Sign in', thingId('Login'), 40),
  screen('Home', 300),
  screen('Failed', 600),
  leads('Sign in', 'Home', { text: richOf('Press it\n[it worked]') }),
  leads('Sign in', 'Failed', { text: richOf('Press it\n[wrong password]') }),
  leads('Home', 'Login'),
  leads('Home', 'Failed'),
);
