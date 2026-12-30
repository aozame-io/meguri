/** Lets new lines go around the shapes that they would cross in the way the page is arranged. */
import type { ThingId } from '../brands';
import { grow, overlaps } from '../canvas/geometry';
import { GIVE, goesOver, isStrange, standing } from '../draw/crossing';
import { sceneOf } from '../draw/scene';
import { guessed, measureOn } from '../draw/text';
import { lineTextBox } from '../draw/textBounds';
import type { Page } from '../model';
import { isLane } from '../shapes/lanes';

/** `leaning` are the lines that got their way from the page, and not from who wrote them. */
export function freed(page: Page, leaning: ReadonlySet<ThingId>): Page {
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
  return {
    ...page,
    things: page.things.map((thing) =>
      thing.kind === 'line' && leaning.has(thing.id) && isOver(thing.id)
        ? { ...thing, leans: undefined }
        : thing,
    ),
  };
}
