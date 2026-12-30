/** Finds shapes by where they begin from the left, without a look at each: a page can have ten thousand beside each other. */
import type { Shape, Thing } from '../model';

type Spot = { readonly shape: Shape; readonly order: number };
/** By the list that they are in: it is made anew with each change. */
const known = new WeakMap<readonly Thing[], readonly Spot[]>();
function spotsOf(things: readonly Thing[]): readonly Spot[] {
  const before = known.get(things);
  if (before !== undefined) return before;
  const spots = things
    .flatMap((shape, order) => (shape.kind === 'shape' && !shape.hidden ? [{ shape, order }] : []))
    .toSorted((a, b) => a.shape.box.x - b.shape.box.x);
  known.set(things, spots);
  return spots;
}
/** The first one that begins at such a place or after it, by halves. */
function firstFrom(spots: readonly Spot[], x: number, low = 0, high = spots.length): number {
  if (low >= high) return low;
  const middle = Math.floor((low + high) / 2);
  return (spots[middle]?.shape.box.x ?? x) < x
    ? firstFrom(spots, x, middle + 1, high)
    : firstFrom(spots, x, low, middle);
}

/** The shapes that are seen and begin from one place up to another from the left, in the order that they are drawn in. */
export function beginningAt(things: readonly Thing[], from: number, to: number): Shape[] {
  const spots = spotsOf(things);
  return spots
    .slice(firstFrom(spots, from), firstFrom(spots, to))
    .toSorted((a, b) => a.order - b.order)
    .map(({ shape }) => shape);
}
