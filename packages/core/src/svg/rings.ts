/** A path of an SVG as one form with several rings, whose points can be moved. */
import type { Point } from '../canvas/geometry';
import { wayOfPath, type Knot, type Way } from '../shapes/knots';
import { CLOSE, flattened, strokesOf, type Path } from '../shapes/path';

type Ring = { readonly way: Way; readonly points: readonly Point[] };

/** More than 0 for one that goes the way of a clock. */
const areaOf = (points: readonly Point[]): number =>
  points.reduce((sum, a, i) => {
    const b = points[(i + 1) % points.length] ?? a;
    return sum + (a.x * b.y - b.x * a.y) / 2;
  }, 0);
const holdsPoint = (ring: readonly Point[], { x, y }: Point): boolean =>
  ring.reduce((is, a, i) => {
    const b = ring[(i + 1) % ring.length] ?? a;
    const crosses = a.y > y !== b.y > y && x < a.x + ((y - a.y) / (b.y - a.y)) * (b.x - a.x);
    return crosses ? !is : is;
  }, false);
const backwards = (knots: readonly Knot[]): Knot[] =>
  knots.toReversed().map(({ at, before, after }) => ({ at, before: after, after: before }));

/**
 * Where every second ring is a hole, the way it goes around has to say so: a form here counts how often it is gone around.
 */
function woundApart(rings: readonly Ring[]): Way[] {
  return rings.map((ring) => {
    const [first] = ring.points;
    const depth =
      first === undefined
        ? 0
        : rings.filter((other) => other !== ring && holdsPoint(other.points, first)).length;
    const isClockwise = areaOf(ring.points) > 0;
    return isClockwise === (depth % 2 === 0)
      ? ring.way
      : { ...ring.way, knots: backwards(ring.way.knots) };
  });
}

/** Beside one that is open, a closed ring says where it ends. */
function endedKnots({ knots, closed }: Way): readonly Knot[] {
  const [first] = knots;
  return !closed || first === undefined
    ? knots
    : [...knots, { at: first.at, before: first.before }];
}

/** `isFilled` is for one without a line around it, where nobody sees whether it is closed. */
export function wayOfRings(
  path: Path,
  { isFilled, evenOdd }: { isFilled: boolean; evenOdd: boolean },
): Way | undefined {
  const rings = strokesOf(path).flatMap((stroke): Ring[] => {
    const isOpen = stroke.at(-1)?.by !== 'close';
    const way = wayOfPath(isFilled && isOpen ? [...stroke, CLOSE] : stroke);
    return way === undefined ? [] : [{ way, points: flattened(stroke) }];
  });
  if (rings.length === 0) return undefined;
  const ways = evenOdd && rings.length > 1 ? woundApart(rings) : rings.map(({ way }) => way);
  const closed = ways.every((way) => way.closed);
  const all = ways.map((way) => (closed ? way.knots : endedKnots(way)));
  let start = 0;
  const starts = all.slice(0, -1).map((knots) => (start += knots.length));
  return { knots: all.flat(), closed, ...(starts.length === 0 ? {} : { starts }) };
}
