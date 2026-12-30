/** What is let go on a line from the list of shapes: a shape comes between its two ends, a text is written on it. */
import { NO_THING, type ThingId } from '../brands';
import { add, middle, minus, type Box, type Point } from '../canvas/geometry';
import type { Laid } from '../draw/scene';
import { newId } from '../id';
import { awayFromWay, textPlace } from '../lines/bends';
import { pointAlong } from '../lines/route';
import { endAt, type Line, type Page, type Thing } from '../model';
import { isLocked } from '../shapes/place';
import type { AddingOptions } from './adding';
import { containerAt } from './containers';
import type { Editor } from './editor';
import { moved } from './edits';
import { withRoomAt, type Axis } from './makingRoom';
import type { Stamp } from './softening';

/** As near as this, in pixels on the screen, it is meant for the line. */
const NEAR = 10;
/** The shortest that a line is made on each side of the new shape. */
const GAP = 40;

const between = (value: number, least: number, most: number): number =>
  Math.min(most, Math.max(least, value));
/** The page with the things of another one in place of its own. */
function withThingsOf(page: Page, other: Page): Page {
  const byId = new Map(other.things.map((thing) => [thing.id, thing]));
  return { ...page, things: page.things.map((thing) => byId.get(thing.id) ?? thing) };
}

const partAt = ({ points }: Laid, at: Point): number => textPlace(points, at, 0).textAt.x;

/** The page with the line in two at that point, and what stands at its far end on the second. What is written on it stays with the first. */
function parted(page: Page, laid: Laid, id: ThingId, at: Point): Page {
  const part = partAt(laid, at);
  const isBefore = laid.line.via.map((point) => partAt(laid, add(point, laid.origin)) < part);
  const second = newId();
  return {
    ...page,
    things: page.things.flatMap((thing): Thing[] => {
      if (thing.id !== laid.line.id || thing.kind !== 'line') {
        const isFar =
          thing.kind === 'shape' && thing.parent === laid.line.id && (thing.placed?.x ?? -1) > part;
        return [isFar ? { ...thing, parent: second } : thing];
      }
      const other: Line = {
        ...thing,
        id: second,
        from: endAt(id),
        via: thing.via.filter((_, i) => isBefore[i] !== true),
        text: [],
        name: undefined,
        told: undefined,
        means: undefined,
        role: undefined,
        copyOf: undefined,
      };
      return [
        { ...thing, to: endAt(id), via: thing.via.filter((_, i) => isBefore[i] === true) },
        other,
      ];
    }),
  };
}

/** How far the new box goes along the way, and how far all that comes after it, so that lines are seen on both of its sides. */
function roomFor(
  { from, to }: Laid,
  box: Box,
  axis: Axis,
): { by: number; after: number; more: number } | undefined {
  if (from === undefined || to === undefined) return undefined;
  const size = axis === 'x' ? 'width' : 'height';
  const [first, last] = from.box[axis] <= to.box[axis] ? [from.box, to.box] : [to.box, from.box];
  const end = first[axis] + first[size];
  if (last[axis] < end) return undefined;
  const isTight = last[axis] - end < box[size] + 2 * GAP;
  const start = isTight ? end + GAP : between(box[axis], end + GAP, last[axis] - GAP - box[size]);
  return {
    by: start - box[axis],
    after: last[axis],
    more: isTight ? start + box[size] + GAP - last[axis] : 0,
  };
}

export function ontoLineCommands(editor: Editor, { withNew }: Pick<AddingOptions, 'withNew'>) {
  /** The nearest line there that can be changed. */
  const lineAt = (point: Point): Laid | undefined => {
    const { lines, family } = editor.scene();
    const near = [...lines.values()]
      .filter(({ line }) => !isLocked(family, line))
      .map((laid) => ({ laid, away: awayFromWay(laid.points, point) }))
      .filter(({ away }) => away * editor.state().view.scale <= NEAR);
    return near.toSorted((a, b) => a.away - b.away)[0]?.laid;
  };
  /** Whether the two that it joins stand on a layer, where others can go out of the way. */
  const isLoose = ({ from, to }: Laid): boolean => {
    const { byId } = editor.scene().family;
    return [from, to].every((one) => byId.get(one?.shape.parent ?? '')?.kind === 'layer');
  };
  return {
    /** The line at that point, for a text that is let go there. */
    lineAt: (point: Point): ThingId | undefined => lineAt(point)?.line.id,
    /** The page with a new shape between the two ends of the line there. Nothing for what is no single shape, or is there to hold others. */
    withNewOnLine(what: Stamp, point: Point): ReturnType<AddingOptions['withNew']> | undefined {
      const laid = what === 'text' ? undefined : lineAt(point);
      const home = containerAt(editor.scene(), point);
      if (laid === undefined || home?.shape.stack !== undefined) return undefined;
      const { page, ids } = withNew(what, point, home);
      const [id = NO_THING, second] = ids;
      const shape = page.things.find((thing) => thing.id === id);
      const box = editor.boundsIn(page, ids);
      if (second !== undefined || shape?.kind !== 'shape' || shape.container) return undefined;
      if (box === undefined) return undefined;
      // Its middle comes onto the line: beside it, a straight line would get two corners
      const { point: on, to } = pointAlong(laid.points, (partAt(laid, point) + 1) / 2);
      const axis = Math.abs(to.x) >= Math.abs(to.y) ? 'x' : 'y';
      const { [axis]: _, ...across } = minus(on, middle(box));
      const isFree = page.slide === undefined && home === undefined && isLoose(laid);
      const room = isFree ? roomFor(laid, box, axis) : undefined;
      const made = moved(page, ids, { x: 0, y: 0, ...across, [axis]: room?.by ?? 0 });
      const wide =
        room === undefined || room.more === 0
          ? made
          : withThingsOf(made, withRoomAt(editor.scene(), room.after, axis, room.more));
      return { page: parted(wide, laid, id, on), ids };
    },
  };
}
