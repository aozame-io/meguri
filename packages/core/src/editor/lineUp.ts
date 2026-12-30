/** Edits that line shapes up with each other: along an edge or a middle, as far apart, and as large. */
import type { ThingId } from '../brands';
import { boxAround, type Box, type Point } from '../canvas/geometry';
import type { Page } from '../model';
import { movedApart } from './edits';
import { placedAt } from './sizes';

export type AlignTo = 'left' | 'center' | 'right' | 'top' | 'middle' | 'bottom';
export type Axis = 'x' | 'y';
/** The boxes of what is chosen, as it is seen on the sheet. */
export type Boxes = ReadonlyMap<ThingId, Box>;

const SIZE = { x: 'width', y: 'height' } as const;

/** Along which axis each goes, and to which part of the box around all. */
const WAYS: Readonly<Record<AlignTo, readonly [Axis, number]>> = {
  left: ['x', 0],
  center: ['x', 0.5],
  right: ['x', 1],
  top: ['y', 0],
  middle: ['y', 0.5],
  bottom: ['y', 1],
};
const along = (axis: Axis, by: number): Point => (axis === 'x' ? { x: by, y: 0 } : { x: 0, y: by });
function wayTo(box: Box, all: Box, to: AlignTo): Point {
  const [axis, part] = WAYS[to];
  const spare = all[SIZE[axis]] - box[SIZE[axis]];
  return along(axis, all[axis] - box[axis] + spare * part);
}

/** Moves each to the same edge or middle of the box around all of them, or of the one they are in. */
export function aligned(page: Page, boxes: Boxes, to: AlignTo, home?: Box): Page {
  const all =
    home ??
    boxAround(
      [...boxes.values()].flatMap((box) => [box, { x: box.x + box.width, y: box.y + box.height }]),
    );
  if (all === undefined || (home === undefined && boxes.size < 2)) return page;
  return movedApart(page, new Map(Array.from(boxes, ([id, box]) => [id, wayTo(box, all, to)])));
}

/** From the first to the last along an axis, by their middles. */
const inOrder = (boxes: Boxes, axis: Axis): [ThingId, Box][] =>
  [...boxes].toSorted(
    ([, a], [, b]) => a[axis] + a[SIZE[axis]] / 2 - (b[axis] + b[SIZE[axis]] / 2),
  );

/** The gaps between them; nothing where two of them do not stand after each other. */
export function gapsIn(boxes: Boxes, axis: Axis): number[] | undefined {
  const row = inOrder(boxes, axis).map(([, box]) => box);
  const gaps = row.slice(1).map((box, i) => {
    const before = row[i] ?? box;
    return Math.round((box[axis] - before[axis] - before[SIZE[axis]]) * 100) / 100;
  });
  return gaps.length > 0 && gaps.every((gap) => gap >= 0) ? gaps : undefined;
}
/** Leaves the first where it is, and that gap between each two. */
export function spaced(page: Page, boxes: Boxes, axis: Axis, gap: number): Page {
  const row = inOrder(boxes, axis);
  const ways = new Map<ThingId, Point>();
  let at = row[0]?.[1][axis] ?? 0;
  row.forEach(([id, box]) => {
    const by = at - box[axis];
    // The sum of many gaps is a hair off
    if (Math.abs(by) > 1e-6) ways.set(id, along(axis, by));
    at += box[SIZE[axis]] + gap;
  });
  return movedApart(page, ways);
}

/** Leaves the first and the last where they are, and the same gap between each two. */
export function spreadOut(page: Page, boxes: Boxes, axis: Axis): Page {
  const size = SIZE[axis];
  const row = inOrder(boxes, axis);
  const [first, last] = [row[0]?.[1], row.at(-1)?.[1]];
  if (first === undefined || last === undefined || row.length < 3) return page;
  const filled = row.reduce((sum, [, box]) => sum + box[size], 0);
  const gap = (last[axis] + last[size] - first[axis] - filled) / (row.length - 1);
  return spaced(page, boxes, axis, gap);
}

/** Makes all as wide, or as high, as the largest. The boxes are those before a turn. */
export function sameSize(page: Page, boxes: Boxes, axis: Axis): Page {
  if (boxes.size < 2) return page;
  const size = SIZE[axis];
  const most = Math.max(...[...boxes.values()].map((box) => box[size]));
  const wanted = [...boxes].filter(([, box]) => box[size] !== most);
  return wanted.length === 0
    ? page
    : placedAt(page, new Map(wanted.map(([id, box]) => [id, { ...box, [size]: most }])));
}
