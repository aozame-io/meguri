/** What a drag can line up with: the shapes that stand around, and the columns of the frames. */
import type { Box } from '../canvas/geometry';
import { columnBoxes } from '../columns';
import { boundsOf, type Scene } from '../draw/scene';
import { isOnLine, withInner } from '../shapes/place';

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
  return { all: boxes(new Set()), others: boxes(going) };
}
