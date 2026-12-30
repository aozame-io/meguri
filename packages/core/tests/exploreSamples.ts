/** Shapes that are joined by lines, and what is found around one of them. */
import { PageId, type ThingId, sure } from '../src/brands';
import { sceneOf } from '../src/draw/scene';
import { guessed } from '../src/draw/text';
import { joinsOf, type Way } from '../src/explore/joins';
import { nearbyPage, reachedFrom } from '../src/explore/nearby';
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
import { thingId } from './ids';

const layer = newLayer(thingId('layer1'));
export const shape = (id: ThingId, more: Partial<Shape> = {}): Shape => ({
  ...newShape('rectangle', layer.id, { x: 0, y: 0, width: 100, height: 40 }),
  id,
  text: richOf(id),
  ...more,
});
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
export const of = (...things: Thing[]) => {
  const scene = sceneOf(pageOf(...things), { measure: guessed, live: false });
  const joins = joinsOf(scene);
  const reach = (start: ThingId, levels = 1, way: Way = 'both', opened: readonly string[] = []) =>
    reachedFrom(joins, { start, levels, way, opened: new Set(opened) });
  const ids = (...given: Parameters<typeof reach>): string[] => [...reach(...given).ids];
  const shown = (...given: Parameters<typeof reach>): Page =>
    nearbyPage(scene, joins, reach(...given), (count) => `+${String(count)}`);
  return { joins, reach, ids, shown };
};
export const NONE = { head: 'none', size: 6, filled: true };
export const HEAD = { head: 'classic', size: 6, filled: true };

/** a → b → c → d, and x → b. */
export const CHAIN: readonly Thing[] = [
  ...['a', 'b', 'c', 'd', 'x'].map((id) => shape(thingId(id))),
  line('a', 'b'),
  line('b', 'c'),
  line('c', 'd'),
  line('x', 'b'),
];
export const fan = (count: number): Thing[] => [
  shape(thingId('hub')),
  ...Array.from({ length: count }, (_, i) => [
    shape(thingId(`n${String(i)}`)),
    line('hub', `n${String(i)}`),
  ]).flat(),
];
export const thingIn = (page: Page, id: string): Thing => {
  const found = page.things.find((thing) => thing.id === id);
  if (found === undefined) throw new Error(`no ${id}`);
  return found;
};
export const shapeIn = (page: Page, id: string): Shape => {
  const found = thingIn(page, id);
  if (found.kind !== 'shape') throw new Error(`${id} is no shape`);
  return found;
};
