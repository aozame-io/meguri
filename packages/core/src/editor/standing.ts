/** What a drag can line up with: the shapes that stand around, the columns of the frames, the slide, and the guide lines. */
import type { ThingId } from '../brands';
import type { Box } from '../canvas/geometry';
import { columnBoxes, rowBoxes } from '../columns';
import { boundsOf, type Scene } from '../draw/scene';
import { NO_GUIDES, type PageGuides } from '../pageGuides';
import { isOnLine, withInner } from '../shapes/place';
import { slideBox } from '../slide';
import type { Editor } from './editor';

/** The boxes of all, and of those that do not go along with these. */
export function standing(scene: Scene, ids: readonly ThingId[]): { all: Box[]; others: Box[] } {
  const going = withInner(scene.family, ids);
  const boxes = (without: ReadonlySet<string>): Box[] =>
    [...scene.placed.values()].flatMap(({ shape, box, rotation }) => {
      if (without.has(shape.id) || shape.shape === 'group' || isOnLine(scene.family, shape))
        return [];
      const own = boundsOf(scene, shape.id) ?? [];
      if (rotation !== 0 || shape.collapsed) return own;
      return [own, columnBoxes(box, shape.columns), rowBoxes(box, shape.rows)].flat();
    });
  const slide = slideBox(scene.page) ?? [];
  return { all: [boxes(new Set()), slide].flat(), others: [boxes(going), slide].flat() };
}

/** Whether the rulers and the guide lines are seen: from the start where the page has such lines. */
export function hasRulers(editor: Editor): boolean {
  const { rulers, fixed } = editor.state();
  return !fixed && (rulers ?? editor.page().guides !== undefined);
}
/** The guide lines that a drag lines up with: only those that are seen. */
export const guidesSeen = (editor: Editor): PageGuides =>
  (hasRulers(editor) ? editor.page().guides : undefined) ?? NO_GUIDES;
