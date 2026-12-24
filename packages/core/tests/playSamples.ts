/** Small drawings of screens for the tests of playing them. */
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

export const all = (selector: string): HTMLElement[] => [
  ...document.querySelectorAll<HTMLElement>(selector),
];
export const one = (selector: string): HTMLElement => {
  const [found] = all(selector);
  if (found === undefined) throw new Error(`no ${selector}`);
  return found;
};

const layer = newLayer('layer');
export const shape = (id: string, x: number, more: Partial<Shape> = {}): Shape => ({
  ...newShape('rectangle', layer.id, { x, y: 0, width: 200, height: 400 }),
  id,
  text: richOf(id),
  ...more,
});
export const screen = (name: string): Partial<Shape> => ({
  data: [{ name: 'screen', value: name }],
});
export const part = (id: string, x: number, y: number): Shape =>
  shape(id, x, { box: { x, y, width: 80, height: 30 } });
export const line = (from: string, to: string, more: Partial<Line> = {}): Line => ({
  ...newLine(layer.id, endAt(from), endAt(to), 'straight'),
  id: `${from}-${to}`,
  ...more,
});
export const pageOf = (...things: Thing[]): Page => ({
  id: 'p',
  name: 'Page',
  things: [layer, ...things],
  grid: true,
  gridSize: 10,
  background: undefined,
  kept: undefined,
});
export const of = (...things: Thing[]) =>
  prototypeOf(sceneOf(pageOf(...things), { measure: guessed, live: false }));
