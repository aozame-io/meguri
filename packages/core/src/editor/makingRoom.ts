/** Room between what stands on the page: all that comes after a place goes further away, or nearer again. */
import type { Point } from '../canvas/geometry';
import type { Drag, Pressed } from '../canvas/gestures';
import { onGrid } from '../canvas/grid';
import type { Scene } from '../draw/scene';
import type { End, Line, Page } from '../model';
import { isLocked } from '../shapes/place';
import { gridOf, sheetAt, type DragTools } from './drags';
import { patched } from './edits';

export type Axis = 'x' | 'y';
const SIZE = { x: 'width', y: 'height' } as const;

/** What of the page can go out of the way: what stands on a layer, that is seen and not locked. */
const loose = ({ family, order }: Scene) =>
  order.filter(
    (thing) =>
      thing.kind !== 'layer' &&
      family.byId.get(thing.parent ?? '')?.kind === 'layer' &&
      !isLocked(family, thing),
  );

/** How far the first one after the place is from it: so much room can be taken away. */
export function roomAt(scene: Scene, from: number, axis: Axis): number {
  const starts = loose(scene).flatMap((thing) =>
    thing.kind === 'shape' && thing.box[axis] >= from ? thing.box[axis] - from : [],
  );
  return starts.length === 0 ? 0 : Math.min(...starts);
}

/** The page with that much room at the place. Points of lines go along where they are after it. */
export function withRoomAt(scene: Scene, from: number, axis: Axis, by: number): Page {
  const { page } = scene;
  if (by === 0) return page;
  const put = (point: Point): Point =>
    point[axis] >= from ? { ...point, [axis]: point[axis] + by } : point;
  const ended = (end: End): End =>
    end.point === undefined ? end : { ...end, point: put(end.point) };
  const line = (one: Line): Line =>
    one.via.length === 0 && one.from.point === undefined && one.to.point === undefined
      ? one
      : { ...one, via: one.via.map(put), from: ended(one.from), to: ended(one.to) };
  return patched(
    page,
    loose(scene).map(({ id }) => id),
    (thing) => {
      if (thing.kind === 'line') return line(thing);
      if (thing.kind === 'layer' || thing.box[axis] < from) return thing;
      return { ...thing, box: { ...thing.box, [axis]: thing.box[axis] + by } };
    },
  );
}

/** Pulls room in at the place of the press: to the right or down more of it, and the other way less. */
export function makingRoom({ editor, guide }: DragTools, from: Pressed): Drag {
  const page = editor.page();
  const scene = editor.scene();
  const start = sheetAt(editor, from);
  const whole = editor.bounds();
  let last = page;
  return {
    move(at) {
      const to = sheetAt(editor, at);
      const way = { x: to.x - start.x, y: to.y - start.y };
      const axis = Math.abs(way.x) >= Math.abs(way.y) ? 'x' : 'y';
      // Ctrl is part of this drag, and does not leave the grid here
      const wanted = onGrid(way[axis], gridOf(page));
      const by = Math.max(wanted, -roomAt(scene, start[axis], axis));
      last = withRoomAt(scene, start[axis], axis, by);
      const strip = { ...(whole ?? { ...start, width: 0, height: 0 }) };
      guide({
        marquee: { ...strip, [axis]: start[axis] + Math.min(0, by), [SIZE[axis]]: Math.abs(by) },
      });
      editor.draft(last);
    },
    end(_, hasMoved) {
      guide({});
      if (hasMoved) editor.edit(() => last);
    },
    cancel() {
      guide({});
      editor.draft(undefined);
    },
  };
}
