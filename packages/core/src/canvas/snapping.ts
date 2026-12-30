/** Where something that is dragged lines up with what stands around it. */
import type { Gap } from './gaps';
import type { Box, Point } from './geometry';
import { sameSizes } from './sameSize';

/** A line on the sheet, from one end of what lines up to the other. */
export type GuideLine = { readonly from: Point; readonly to: Point };
export type Snapped = {
  /** How far to move it so that it lines up; nothing along an axis where nothing is near. */
  readonly x: number | undefined;
  readonly y: number | undefined;
  readonly lines: readonly GuideLine[];
};
type Axis = 'x' | 'y';
/** Places to line up with that have no end: under `x` those of lines from top to bottom. */
export type Places = Readonly<Record<Axis, readonly number[]>>;
const NO_PLACES: Places = { x: [], y: [] };

const SIZE = { x: 'width', y: 'height' } as const;
/** The places of a box that can line up: its two edges and its middle. */
const spots = (box: Box, axis: Axis): [number, number, number] => {
  const [from, size] = [box[axis], box[SIZE[axis]]];
  return [from, from + size / 2, from + size];
};
const same = (a: number, b: number): boolean => Math.abs(a - b) < 1e-6;

type Near = { axis: Axis; reach: number; places: Places };
/** The shortest way to line up along one axis. Of two that are as short, an edge to an edge or a middle to a middle. */
function nearest(
  box: Box,
  others: readonly Box[],
  { axis, reach, places }: Near,
): number | undefined {
  // Asked for every shape of the page at each step of a drag, so nothing is made on the way
  let best: number | undefined;
  let least = reach;
  const own = spots(box, axis);
  const size = SIZE[axis];
  // oxlint-disable-next-line no-restricted-syntax -- asked for every shape at each step of a drag, and makes nothing on the way
  for (const other of others)
    // oxlint-disable-next-line no-restricted-syntax -- three places of one shape, without a list for them
    for (let i = 0; i < 3; i += 1) {
      const to = other[axis] + (other[size] * i) / 2;
      // oxlint-disable-next-line no-restricted-syntax -- three places of the other, without a list for them
      for (let j = 0; j < 3; j += 1) {
        const by = to - (own[j] ?? 0);
        // A middle on an edge is seldom what is meant
        const cost = Math.abs(by) + (i % 2 === j % 2 ? 0 : reach / 2);
        if (best === undefined ? cost <= reach : cost < least) {
          best = by;
          least = cost;
        }
      }
    }
  places[axis].forEach((place) => {
    own.forEach((spot) => {
      const by = place - spot;
      if (best === undefined ? Math.abs(by) > reach : Math.abs(by) >= least) return;
      best = by;
      least = Math.abs(by);
    });
  });
  return best;
}

/** One line for each place that lines up, over all the boxes that are on it. */
function linesOf(box: Box, others: readonly Box[], axis: Axis): GuideLine[] {
  const other = axis === 'x' ? 'y' : 'x';
  return spots(box, axis).flatMap((spot) => {
    const on = others.filter((one) => {
      const [at, size] = [one[axis], one[SIZE[axis]]];
      return same(at, spot) || same(at + size / 2, spot) || same(at + size, spot);
    });
    if (on.length === 0) return [];
    const all = [box, ...on];
    const from = Math.min(...all.map((one) => one[other]));
    const to = Math.max(...all.map((one) => one[other] + one[SIZE[other]]));
    return axis === 'x'
      ? [{ from: { x: spot, y: from }, to: { x: spot, y: to } }]
      : [{ from: { x: from, y: spot }, to: { x: to, y: spot } }];
  });
}

/** Lines a box up with others, and with places, that are no further than `reach` off, along the given axes. */
export function snapped(
  box: Box,
  others: readonly Box[],
  { reach, axes, places = NO_PLACES }: { reach: number; axes: readonly Axis[]; places?: Places },
): Snapped {
  const [x, y] = (['x', 'y'] as const).map((axis) =>
    axes.includes(axis) ? nearest(box, others, { axis, reach, places }) : undefined,
  );
  const there = { ...box, x: box.x + (x ?? 0), y: box.y + (y ?? 0) };
  return {
    x,
    y,
    lines: [
      ...(x === undefined ? [] : linesOf(there, others, 'x')),
      ...(y === undefined ? [] : linesOf(there, others, 'y')),
    ],
  };
}

/** The same for a box that is pulled by a handle: only its pulled edges go to the edges of others, or as far as the box is as large as one of them. */
export function snappedEdges(
  box: Box,
  others: readonly Box[],
  {
    reach,
    pulls,
    places = NO_PLACES,
  }: { reach: number; pulls: Readonly<Record<Axis, number>>; places?: Places },
): {
  box: Box;
  lines: readonly GuideLine[];
  axes: readonly Axis[];
  /** The sizes that are the same, where no edge lines up. */
  sizes: readonly Gap[];
} {
  let next = box;
  const axes = (['x', 'y'] as const).filter((axis) => {
    const size = SIZE[axis];
    if (pulls[axis] === 0) return false;
    const [start, , end] = spots(box, axis);
    const edge = pulls[axis] < 0 ? start : end;
    const ways = [
      ...others.flatMap((other) => {
        const [from, , to] = spots(other, axis);
        return [from - edge, to - edge];
      }),
      ...places[axis].map((place) => place - edge),
      // Last, as of two that are as near the edge counts
      ...others.map((other) => Math.sign(pulls[axis]) * (other[size] - box[size])),
    ];
    const by = ways.reduce((a, b) => (Math.abs(b) < Math.abs(a) ? b : a), Infinity);
    const length = box[size] + Math.sign(pulls[axis]) * by;
    if (Math.abs(by) > reach || length < 1) return false;
    next = { ...next, [axis]: pulls[axis] < 0 ? start + by : start, [size]: length };
    return true;
  });
  /** Of the others, only the pulled edge counts. */
  const linesAt = (axis: Axis): GuideLine[] => {
    const at = pulls[axis] < 0 ? next[axis] : next[axis] + next[SIZE[axis]];
    return linesOf({ ...next, [axis]: at, [SIZE[axis]]: 0 }, others, axis).slice(0, 1);
  };
  const isOnPlace = (axis: Axis): boolean =>
    places[axis].some((place) => spots(next, axis).some((spot) => same(spot, place)));
  return {
    box: next,
    lines: axes.flatMap(linesAt),
    axes,
    sizes: axes.flatMap((axis) =>
      linesAt(axis).length > 0 || isOnPlace(axis) ? [] : sameSizes(next, others, axis),
    ),
  };
}
