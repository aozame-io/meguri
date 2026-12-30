/** The signs on the chosen shape that change its form: how long the head of an arrow is, how high a title. */
import { NO_THING } from '../brands';
import {
  add,
  distance,
  middle,
  minus,
  turned,
  type Box,
  type Point,
  type ScreenPoint,
} from '../canvas/geometry';
import type { Drag, Pressed } from '../canvas/gestures';
import { handleAt, HANDLES, isHandle } from '../canvas/handles';
import { mark, type Mark } from '../canvas/marks';
import { toScreen, type View } from '../canvas/view';
import type { Page } from '../model';
import type { Lever } from '../shapes/lever';
import { leversOf, leverSpot, pulledTo } from '../shapes/levers';
import { putting, type Placed } from '../shapes/place';
import { sheetAt, type DragTools } from './drags';
import { patched } from './edits';
import { grip, reachOf } from './grips';

/** A smaller shape has no room for them on the screen beside the handles for its size. */
const ROOM = 40;

/** A point of the form on the sheet. */
const onSheet = ({ shape, box, rotation }: Placed, point: Point): Point =>
  turned(add(box, putting(shape, box)(point)), middle(box), rotation);

/** A little further in, where it would lie on a handle for the size. */
function clearOf(
  at: ScreenPoint,
  { box, rotation }: Placed,
  view: View,
  touch: boolean,
): ScreenPoint {
  const center = toScreen(view, middle(box));
  const least = 2 * reachOf(touch);
  const isNear = Object.keys(HANDLES).some(
    (name) =>
      isHandle(name) &&
      distance(at, toScreen(view, turned(handleAt(box, name), middle(box), rotation))) < least,
  );
  const far = distance(at, center);
  if (!isNear || far === 0) return at;
  const by = Math.min(least, far) / far;
  return { x: at.x + (center.x - at.x) * by, y: at.y + (center.y - at.y) * by };
}

export function leverMarks(placed: Placed | undefined, view: View, touch: boolean): Mark[] {
  if (placed === undefined || sizeOn(placed.box, view) < ROOM) return [];
  return leversOf(placed.shape, placed.box).map((lever) => {
    const spot = toScreen(view, onSheet(placed, leverSpot(lever, lever.value)));
    const at = clearOf(spot, placed, view, touch);
    const [x, y] = [at.x.toFixed(1), at.y.toFixed(1)];
    return grip(
      at,
      { 'data-lever': lever.name, style: 'cursor: pointer' },
      touch,
      mark('path', {
        d: 'M0 -5.5 L5.5 0 L0 5.5 L-5.5 0 Z',
        'data-part': 'lever',
        transform: `translate(${x} ${y})`,
      }),
    );
  });
}
const sizeOn = ({ width, height }: Box, { scale }: View): number => Math.min(width, height) * scale;

/** In whole pixels, and parts of a side in whole percents. */
const tidied = ({ unit }: Lever, value: number): number =>
  unit === 'px' ? Math.round(value) : Math.round(value * 100) / 100;

/** Pulls one of them. It goes by the way of the pointer, so that it does not jump to it at the start. */
export function pullingAt({ editor }: DragTools, from: Pressed): Drag | undefined {
  const name =
    from.target instanceof Element
      ? from.target.closest<SVGElement>('[data-lever]')?.dataset['lever']
      : undefined;
  const [id] = editor.selection();
  const placed = editor.scene().placed.get(id ?? NO_THING);
  const lever = placed && leversOf(placed.shape, placed.box).find((one) => one.name === name);
  if (placed === undefined || lever === undefined) return undefined;
  const page = editor.page();
  const start = sheetAt(editor, from);
  const way = minus(onSheet(placed, leverSpot(lever, 1)), onSheet(placed, leverSpot(lever, 0)));
  const long = way.x ** 2 + way.y ** 2;
  let last: Page = page;
  return {
    move(at) {
      const by = minus(sheetAt(editor, at), start);
      const value = tidied(lever, lever.value + (by.x * way.x + by.y * way.y) / long);
      last = patched(page, [placed.shape.id], (thing) =>
        thing.kind === 'shape' ? pulledTo(thing, lever, value) : thing,
      );
      editor.draft(last);
    },
    end(_, hasMoved) {
      editor.draft(undefined);
      if (hasMoved) editor.edit(() => last);
    },
    cancel() {
      editor.draft(undefined);
    },
  };
}
