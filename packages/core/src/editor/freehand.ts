/** Drawing as with a pencil on paper: the way that the pointer goes. The tool stays, for the next stroke. */
import type { Point } from '../canvas/geometry';
import type { Drag, Pressed } from '../canvas/gestures';
import { newId } from '../id';
import type { Shape } from '../model';
import { outlineOf, thinned, type Dab } from '../shapes/brushStroke';
import { wayOfStroke } from '../shapes/stroke';
import { containerAt, rehomed } from './containers';
import { sheetAt, type DragTools } from './drags';
import { inserted } from './edits';
import { halfOf } from './sketching';
import { likeStandard } from './standard';
import { drawnShape, unfilled } from './ways';

/** How far the way may go beside the hand, and how near its ends mean a closed form. In pixels of the screen. */
const [OFF, NEAR] = [1.5, 12];
/** The hand trembles by less than this, also in pixels. */
const APART = 3;

export function strokeAt({ editor }: DragTools, begin: Pressed): Drag {
  const first = sheetAt(editor, begin);
  const { sketching } = editor.state();
  const dabs: Dab[] = [{ at: first, half: halfOf(sketching, begin) }];
  const id = newId();
  const lineNow = (): Shape | undefined => {
    const { scale } = editor.state().view;
    const points: Point[] = dabs.map(({ at }) => at);
    const way = wayOfStroke(points, { off: OFF / scale, near: NEAR / scale });
    // A ring around something must not cover it
    return way && unfilled(likeStandard(editor, unfilled(drawnShape(way, editor.layer()))));
  };
  const paintNow = (): Shape | undefined => {
    const { scale } = editor.state().view;
    const outline = outlineOf(thinned(dabs, APART / scale));
    const way = outline && wayOfStroke(outline, { off: OFF / 3 / scale, near: 0 });
    if (way === undefined) return undefined;
    const shape = likeStandard(editor, drawnShape(way, editor.layer()));
    // The color of a line is that of the paint
    const { stroke } = shape.look;
    return { ...shape, look: { ...shape.look, fill: stroke, stroke: undefined } };
  };
  const shapeNow = (): Shape | undefined => {
    const shape = sketching.brush ? paintNow() : lineNow();
    return shape && { ...shape, id };
  };
  return {
    move(at) {
      const before = dabs.at(-1)?.half ?? 0;
      // The pressure jumps from one event to the next
      dabs.push({ at: sheetAt(editor, at), half: (before + halfOf(sketching, at)) / 2 });
      const shape = shapeNow();
      if (shape !== undefined) editor.draft(inserted(editor.page(), [shape]));
    },
    end(_, hasMoved) {
      editor.draft(undefined);
      const shape = hasMoved ? shapeNow() : undefined;
      if (shape === undefined) return;
      const home = containerAt(editor.scene(), first)?.shape.id;
      editor.edit((page) => rehomed(inserted(page, [shape]), [id], home));
    },
    cancel: () => editor.draft(undefined),
  };
}
