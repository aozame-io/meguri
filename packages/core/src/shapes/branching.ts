/** Lines that branch: several open rings of one way with points at the same spot. Those go together wherever they go. */
import { distance, type Point } from '../canvas/geometry';
import type { Knot, Way } from './knots';
import { ringed, ringsOfWay } from './parting';

/** Points as near as this are at the same spot. */
const SAME = 0.01;

/** Those points, and all others at their spots. */
export function tiedKnots({ knots }: Way, indexes: readonly number[]): number[] {
  const spots = indexes.flatMap((index) => knots[index]?.at ?? []);
  return knots.flatMap(({ at }, i) =>
    spots.some((spot) => distance(spot, at) <= SAME) ? [i] : [],
  );
}

/** The point of a way that is the nearest to a place, as long as it is no farther than so much. */
export function knotNear({ knots }: Way, place: Point, most: number): Point | undefined {
  const [first] = knots
    .map(({ at }) => ({ at, away: distance(at, place) }))
    .filter(({ away }) => away <= most)
    .toSorted((a, b) => a.away - b.away);
  return first?.at;
}

/** A ring that ends where it began, as an open one. */
const opened = ({ knots }: Pick<Way, 'knots'>): Way => {
  const [first] = knots;
  if (first === undefined) return { knots, closed: false };
  const { at, before } = first;
  const last: Knot = before === undefined ? { at } : { at, before };
  return { knots: [...knots, last], closed: false };
};

/** The way with one more line in it. All of them are open then, so that each can end at a point of another. */
export function withStroke(way: Way, knots: readonly Knot[], closed = false): Way {
  const rings = ringsOfWay(way).map((ring) => (ring.closed ? opened(ring) : ring));
  const stroke = closed ? opened({ knots }) : { knots, closed: false };
  return ringed([...rings, stroke]) ?? way;
}
