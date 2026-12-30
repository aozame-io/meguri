/** Small drawings of screens for the tests of playing them. */
import { ModeId, PageId, StyleId, type ThingId, sure } from '../src/brands';
import { sceneOf } from '../src/draw/scene';
import { guessed } from '../src/draw/text';
import { newLine, newShape } from '../src/file/fresh';
import {
  endAt,
  newLayer,
  richOf,
  type Line,
  type Page,
  type Shape,
  type Thing,
} from '../src/model';
import { prototypeOf } from '../src/play/moves';
import type { Styles } from '../src/style';
import { thingId } from './ids';

/** One style of each kind, and a mode. */
export const PLAY_STYLES: Styles = {
  colors: [
    {
      id: sure(StyleId, 'ink'),
      name: 'Ink',
      color: '#111111',
      modes: { [sure(ModeId, 'night')]: { color: '#eeeeee' } },
    },
  ],
  texts: [],
  lengths: [{ id: sure(StyleId, 'count'), name: 'Count', length: 2 }],
  words: [
    {
      id: sure(StyleId, 'hello'),
      name: 'Hello',
      words: 'Hello',
      modes: { [sure(ModeId, 'night')]: { words: 'Good night' } },
    },
  ],
  switches: [{ id: sure(StyleId, 'agreed'), name: 'Agreed', on: false }],
  modes: [{ id: sure(ModeId, 'night'), name: 'Night' }],
};

export const all = (selector: string): HTMLElement[] => [
  ...document.querySelectorAll<HTMLElement>(selector),
];
export const one = (selector: string): HTMLElement => {
  const [found] = all(selector);
  if (found === undefined) throw new Error(`no ${selector}`);
  return found;
};

const layer = newLayer(thingId('layer'));
export const shape = (id: ThingId, x: number, more: Partial<Shape> = {}): Shape => ({
  ...newShape('rectangle', layer.id, { x, y: 0, width: 200, height: 400 }),
  id,
  text: richOf(id),
  ...more,
});
export const screen = (name: string): Partial<Shape> => ({
  data: [{ name: 'screen', value: name }],
});
export const part = (id: string, x: number, y: number): Shape =>
  shape(thingId(id), x, { box: { x, y, width: 80, height: 30 } });
export const line = (from: string, to: string, more: Partial<Line> = {}): Line => ({
  ...newLine(layer.id, endAt(thingId(from)), endAt(thingId(to)), 'straight'),
  id: thingId(`${from}-${to}`),
  ...more,
});
export const pageOf = (...things: Thing[]): Page => ({
  id: sure(PageId, 'p'),
  name: 'Page',
  things: [layer, ...things],
  grid: true,
  gridSize: 10,
  background: undefined,
  kept: undefined,
});
export const of = (...things: Thing[]) =>
  prototypeOf(sceneOf(pageOf(...things), { measure: guessed, live: false }));
