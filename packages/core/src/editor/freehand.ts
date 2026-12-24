/** Drawing as with a pencil on paper: the way that the pointer goes. The tool stays, for the next stroke. */
import type { Point } from '../canvas/geometry';
import type { Drag, Pressed } from '../canvas/gestures';
import { newId } from '../id';
import type { Shape } from '../model';
import { wayOfStroke } from '../shapes/stroke';
import { containerAt, rehomed } from './containers';
import { sheetAt, type DragTools } from './drags';
import { inserted } from './edits';
import { likeStandard } from './standard';
import { drawnShape } from './ways';

/** How far the way may go beside the hand, and how near its ends mean a closed form. In pixels of the screen. */
const [OFF, NEAR] = [1.5, 12];

export function strokeAt({ editor }: DragTools, begin: Pressed): Drag {
  const first = sheetAt(editor, begin);
  const points: Point[] = [first];
  const id = newId();
  const shapeNow = (): Shape | undefined => {
    const { view, standard } = editor.state();
    const way = wayOfStroke(points, { off: OFF / view.scale, near: NEAR / view.scale });
    if (way === undefined) return undefined;
    const shape = likeStandard(drawnShape(way, editor.layer()), standard);
    // A ring around something must not cover it
    return { ...shape, id, look: { ...shape.look, fill: undefined } };
  };
  return {
    move(at) {
      points.push(sheetAt(editor, at));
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
