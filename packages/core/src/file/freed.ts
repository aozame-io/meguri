/** Lets new lines go around the shapes that they would cross in the way the page is arranged. */
import { NO_THING, type ThingId } from '../brands';
import { grow, overlaps, type Box, type Point } from '../canvas/geometry';
import { GIVE, goesOver, isStrange, standing } from '../draw/crossing';
import { sceneOf } from '../draw/scene';
import { guessed, measureOn } from '../draw/text';
import { lineTextBox } from '../draw/textBounds';
import type { End, Page } from '../model';
import { isLane } from '../shapes/lanes';
import type { Direction } from '../written/sketch';

/** Whether all of the second one stands before the first, against the way that the page goes. */
const isBack = (from: Box, to: Box, way: Direction): boolean =>
  ({
    right: to.x + to.width <= from.x,
    left: to.x >= from.x + from.width,
    down: to.y + to.height <= from.y,
    up: to.y >= from.y + from.height,
  })[way];
/** It goes below the row, or beside the column, where the lines that lead on do not go. */
const BACK: Readonly<Record<'across' | 'down', readonly [Point, Point]>> = {
  across: [
    { x: 0.35, y: 1 },
    { x: 0.65, y: 1 },
  ],
  down: [
    { x: 1, y: 0.35 },
    { x: 1, y: 0.65 },
  ],
};

/** `leaning` are the lines that got their way from the page, and not from who wrote them. */
export function freed(page: Page, leaning: ReadonlySet<ThingId>, way: Direction | undefined): Page {
  if (leaning.size === 0) return page;
  const scene = sceneOf(page, { measure: measureOn(page, guessed), live: false });
  const shapes = standing(scene.placed.values());
  const isOver = (id: ThingId): boolean => {
    const laid = scene.lines.get(id);
    if (laid === undefined) return false;
    const text = lineTextBox(laid, guessed);
    return shapes.some(({ shape, box }) => {
      if (!isStrange(scene.family, laid, shape)) return false;
      // One along its edge is as hard to read
      const isOn = goesOver(laid.points, grow(box, 2 * GIVE));
      return isOn || (text !== undefined && !isLane(shape) && overlaps(box, text));
    });
  };
  const boxOf = (end: End): Box | undefined =>
    end.at === undefined ? scene.placed.get(end.thing ?? NO_THING)?.box : undefined;
  return {
    ...page,
    things: page.things.map((thing) => {
      if (thing.kind !== 'line' || !leaning.has(thing.id)) return thing;
      const [from, to] = [boxOf(thing.from), boxOf(thing.to)];
      if (way !== undefined && from !== undefined && to !== undefined && isBack(from, to, way)) {
        const [out, back] = BACK[way === 'right' || way === 'left' ? 'across' : 'down'];
        const ends = { from: { ...thing.from, at: out }, to: { ...thing.to, at: back } };
        return { ...thing, ...ends, leans: undefined };
      }
      return isOver(thing.id) ? { ...thing, leans: undefined } : thing;
    }),
  };
}
