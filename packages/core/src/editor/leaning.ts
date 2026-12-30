/** Turning a shape in space by its handle, as if a ball were rolled under the pointer. */
import { add, middle, turned, type Point, type ScreenPoint } from '../canvas/geometry';
import type { Drag, Pressed } from '../canvas/gestures';
import { onGrid } from '../canvas/grid';
import { handleAt } from '../canvas/handles';
import { mark, type Mark } from '../canvas/marks';
import { toScreen, toSheet, type View } from '../canvas/view';
import { lensFor } from '../draw/cutting';
import { backThrough, seenAt } from '../draw/lens';
import type { Scene } from '../draw/scene';
import type { DragTools } from './drags';
import { grip } from './grips';
import { canRepeat, withTilt } from './repeating';
import type { Frame } from './sideArrows';

/** So many degrees for each pixel that the pointer goes. */
const DEGREES = 0.5;
const ZERO: Point = { x: 0, y: 0 };

/** For a shape that is turned already, as others would only have one more sign beside them. */
export function leanHandle(scene: Scene, id: string, frame: Frame, touch: boolean): Mark[] {
  const shape = scene.family.byId.get(id);
  if (shape?.kind !== 'shape' || shape.tilt === undefined || !canRepeat(shape)) return [];
  const { box, rotation } = frame;
  const by = touch ? { x: 66, y: -30 } : { x: 46, y: -20 };
  const at = turned(add(handleAt(box, 'ne'), by), middle(box), rotation);
  return [
    grip(
      at,
      { 'data-lean': '' },
      touch,
      mark('path', {
        d: 'M-7 0 A7 7 0 1 0 7 0 A7 7 0 1 0 -7 0 M-7 0 A7 2.8 0 0 0 7 0 M0 -7 A2.8 7 0 0 0 0 7',
        'data-part': 'turn',
        transform: `translate(${at.x.toFixed(1)} ${at.y.toFixed(1)})`,
      }),
    ),
  ];
}

export function leaning({ editor, guide }: DragTools, from: Pressed): Drag | undefined {
  const page = editor.page();
  const [id] = editor.selection();
  const shape = id === undefined ? undefined : editor.scene().placed.get(id)?.shape;
  if (id === undefined || shape?.tilt === undefined) return undefined;
  const { tilt, rotation } = shape;
  let last = page;
  return {
    move(at) {
      // Its own ways across and down are turned with it
      const by = turned({ x: at.at.x - from.at.x, y: at.at.y - from.at.y }, ZERO, -rotation);
      const step = at.shift ? 15 : 1;
      const [x, y] = [onGrid(tilt.x - by.y * DEGREES, step), onGrid(tilt.y + by.x * DEGREES, step)];
      last = withTilt(page, [id], { ...tilt, x, y });
      guide({ says: `${String(x)}° · ${String(y)}°` });
      editor.draft(last);
    },
    end(_, hasMoved) {
      guide({});
      if (hasMoved) editor.edit(() => last);
      else editor.draft(undefined);
    },
    cancel() {
      guide({});
      editor.draft(undefined);
    },
  };
}

/** Where a point of the screen is seen that belongs to a thing, when that is turned in space. */
export function seenOn(scene: Scene, view: View, id: string): (at: ScreenPoint) => ScreenPoint {
  const lens = lensFor(scene, id);
  return (at) => (lens === undefined ? at : toScreen(view, seenAt(lens, toSheet(view, at))));
}
/** From where the pointer is on the sheet to the place of the thing that is seen there. */
export function underPointer(scene: Scene, id: string | undefined): (at: Point) => Point {
  const lens = id === undefined ? undefined : lensFor(scene, id);
  const back = lens && backThrough(lens);
  return (at) => (back === undefined ? at : seenAt(back, at));
}
