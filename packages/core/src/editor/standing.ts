/** What a drag can line up with: the shapes that stand around, the columns of the frames, and the slide. */
import type { Box } from '../canvas/geometry';
import { columnBoxes } from '../columns';
import { boundsOf, type Scene } from '../draw/scene';
import { isOnLine, withInner } from '../shapes/place';
import { slideBox } from '../slide';

/** The boxes of all, and of those that do not go along with these. */
export function standing(scene: Scene, ids: readonly string[]): { all: Box[]; others: Box[] } {
  const going = withInner(scene.family, ids);
  const boxes = (without: ReadonlySet<string>): Box[] =>
    [...scene.placed.values()].flatMap(({ shape, box, rotation }) => {
      if (without.has(shape.id) || shape.shape === 'group' || isOnLine(scene.family, shape))
        return [];
      const own = boundsOf(scene, shape.id) ?? [];
      const { columns } = shape;
      if (columns === undefined || rotation !== 0 || shape.collapsed) return own;
      return [own, columnBoxes(box, columns)].flat();
    });
  const slide = slideBox(scene.page) ?? [];
  return { all: [boxes(new Set()), slide].flat(), others: [boxes(going), slide].flat() };
}
