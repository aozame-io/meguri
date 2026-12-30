/** Lines that lie on something as if they were a part of it: on another line, or on the edge of a shape. */
import { NO_THING, type ThingId } from '../brands';
import { cornersOf, distance, grow, overlaps, type Box, type Point } from '../canvas/geometry';
import { isLane, titleOf } from '../shapes/lanes';
import type { Placed } from '../shapes/place';
import { GIVE } from './crossing';
import type { Fault } from './legible';
import type { Laid } from './scene';

/** Shorter than this nobody takes two lines for one. */
const SHARED = 24;
/** The same of the edge of a shape, which a line has no reason to go along at all. */
const ON_EDGE = 8;
type Piece = { readonly isLevel: boolean; readonly at: number; readonly ends: [number, number] };
/** The parts of a line that go straight across or straight down. */
const piecesOf = (points: readonly Point[]): Piece[] =>
  points.slice(1).flatMap((b, i): Piece[] => {
    const a: Point = points[i] ?? b;
    const isLevel = Math.abs(a.y - b.y) < 1;
    if (!isLevel && Math.abs(a.x - b.x) >= 1) return [];
    const [from, to] = isLevel ? [a.x, b.x] : [a.y, b.y];
    return [{ isLevel, at: isLevel ? a.y : a.x, ends: [Math.min(from, to), Math.max(from, to)] }];
  });
const spanOf = (pieces: readonly Piece[]): Box => {
  const [xs, ys] = [true, false].map((isLevel) =>
    pieces.flatMap((one) => (one.isLevel === isLevel ? one.ends : [])),
  );
  const all = [
    [...(xs ?? []), ...pieces.flatMap((one) => (one.isLevel ? [] : [one.at]))],
    [...(ys ?? []), ...pieces.flatMap((one) => (one.isLevel ? [one.at] : []))],
  ];
  const [x, y] = all.map((one) => Math.min(...one));
  const [right, bottom] = all.map((one) => Math.max(...one));
  return {
    x: x ?? 0,
    y: y ?? 0,
    width: (right ?? 0) - (x ?? 0),
    height: (bottom ?? 0) - (y ?? 0),
  };
};

const endOf = (id: ThingId | undefined): string => id ?? NO_THING;
/** How far both go the same way. */
const sharedBy = (some: readonly Piece[], others: readonly Piece[]): number =>
  Math.max(
    0,
    ...some.flatMap((one) =>
      others.map((two) =>
        one.isLevel === two.isLevel && Math.abs(one.at - two.at) < GIVE
          ? Math.min(one.ends[1], two.ends[1]) - Math.max(one.ends[0], two.ends[0])
          : 0,
      ),
    ),
  );
/** Its edges, and the line below its title. */
function edgesOf({ shape, box }: Placed): Piece[] {
  const corners = cornersOf(box);
  const around = [...corners, ...corners.slice(0, 1)];
  if (!isLane(shape)) return piecesOf(around);
  const title = titleOf(box.width, box.height, shape.params);
  const below = [
    { x: box.x, y: box.y + title },
    { x: box.x + box.width, y: box.y + title },
  ];
  return [...piecesOf(around), ...piecesOf(below)];
}

/** Where one ends another begins, so that they look like one that only passes the shape. */
const isMet = (one: Laid, other: Laid): boolean => {
  const [end, start] = [one.points.at(-1), other.points[0]];
  return (
    one.line.to.thing !== undefined &&
    one.line.to.thing === other.line.from.thing &&
    // There and back lie on each other, which is told already
    one.line.from.thing !== other.line.to.thing &&
    end !== undefined &&
    start !== undefined &&
    distance(end, start) < ON_EDGE
  );
};

/** Lines that come in where another goes out. It can be read, only not at once: no reason to put a shape far away. */
export const linesMet = (lines: readonly Laid[]): Fault[] =>
  lines.flatMap((one) =>
    lines.flatMap((other): Fault[] =>
      one !== other && isMet(one, other)
        ? [
            {
              ids: [one.line.id, other.line.id],
              text: 'the second line begins where the first ends',
            },
          ]
        : [],
    ),
  );

/** `isAsked` says which lines it is about. Two that begin together, or end together, are meant to look like one. */
export function waysAlike(
  lines: readonly Laid[],
  shapes: readonly Placed[],
  isAsked: (id: ThingId) => boolean,
): Fault[] {
  const all = lines.map(({ line, points }) => {
    const pieces = piecesOf(points);
    return { line, pieces, span: grow(spanOf(pieces), 1), isAsked: isAsked(line.id) };
  });
  const onLines = all.flatMap((one, i) =>
    all.slice(i + 1).flatMap((other): Fault[] => {
      if (!(one.isAsked || other.isAsked) || !overlaps(one.span, other.span)) return [];
      const [a, b] = [one.line, other.line];
      const isTogether = (['from', 'to'] as const).some((end) => {
        const at = endOf(a[end].thing);
        return at !== NO_THING && at === endOf(b[end].thing);
      });
      const isBothWays =
        endOf(a.from.thing) === endOf(b.to.thing) && endOf(a.to.thing) === endOf(b.from.thing);
      if ((isTogether && !isBothWays) || sharedBy(one.pieces, other.pieces) <= SHARED) return [];
      return [{ ids: [a.id, b.id], text: 'the lines lie on each other and look like one' }];
    }),
  );
  const onEdges = shapes.flatMap((placed) => {
    const { shape, box, rotation } = placed;
    if (rotation !== 0 || shape.shape === 'group' || shape.shape === 'text') return [];
    const edges = edgesOf(placed);
    return all.flatMap(({ line, pieces, span, isAsked: isIt }): Fault[] =>
      isIt && overlaps(span, box) && sharedBy(pieces, edges) > ON_EDGE
        ? [{ ids: [line.id, shape.id], text: 'the line runs along an edge of the shape' }]
        : [],
    );
  });
  return [...onLines, ...onEdges];
}
