/** The place around a point that lines go all the way around, also when each of them is open and only crosses the others. */
import type { Point } from '../canvas/geometry';
import { piecesIn } from './combine';
import { back, cutUp, knotsOf, once, ringsOf, sizeOf, tidied, type Cut } from './cuts';
import { isInside, nearFor, outlineOf } from './inside';
import type { Way } from './knots';
import type { Piece } from './meeting';
import { ringed } from './parting';
import type { Path } from './path';

export type Edging = { readonly path: Path; readonly closed: boolean };
export type Face = {
  readonly way: Way;
  /** How much room it takes. */
  readonly size: number;
  /** Which of the lines go around it. */
  readonly of: ReadonlySet<number>;
};

/** Without the ends that lead nowhere, which go around nothing. */
function pruned(cuts: readonly Cut[]): readonly Cut[] {
  const ends = new Map<Point, number>();
  cuts
    .flatMap(({ start, end }) => [start, end])
    .forEach((end) => {
      ends.set(end, (ends.get(end) ?? 0) + 1);
    });
  const left = cuts.filter(({ start, end }) => ends.get(start) !== 1 && ends.get(end) !== 1);
  return left.length === cuts.length ? left : pruned(left);
}

const insideOf = (ring: readonly Cut[]) => outlineOf(ring.map(({ piece }) => piece));

/** Where lines are the same, the first of them counts. Nothing when the place is open somewhere. */
export function faceAt(lines: readonly Edging[], point: Point): Face | undefined {
  const pieces = lines.map(({ path, closed }) => piecesIn(path, closed));
  const owner = new Map<Piece, number>(
    pieces.flatMap((own, i) => own.map((piece) => [piece, i] as const)),
  );
  const near = nearFor(pieces.flat());
  const cuts = pruned([...once(cutUp(pieces.flat(), near), near).keys()]);
  // Each edge has a place on both of its sides, and the ring of a place has it on the right
  const rings = (ringsOf(cuts.flatMap((cut) => [cut, back(cut)])) ?? []).map((ring) => ({
    ring,
    size: sizeOf(ring),
    outline: insideOf(ring),
  }));
  const [around] = rings
    .filter(({ size, outline }) => size > 0 && isInside(outline, point))
    .toSorted((a, b) => a.size - b.size);
  if (around === undefined) return undefined;
  const islands = rings.filter(
    ({ ring, size, outline }) =>
      size < 0 &&
      -size < around.size &&
      !isInside(outline, point) &&
      ring[0] !== undefined &&
      isInside(around.outline, ring[0].start),
  );
  // An island in a hole of the place is not in the place
  const holes = islands.filter(
    (one) =>
      !islands.some(
        (other) =>
          other !== one && one.ring[0] !== undefined && isInside(other.outline, one.ring[0].start),
      ),
  );
  const found = [around, ...holes];
  const way = ringed(found.map(({ ring }) => ({ knots: knotsOf(tidied(ring)), closed: true })));
  return (
    way && {
      way,
      size: found.reduce((sum, { size }) => sum + size, 0),
      of: new Set(
        found.flatMap(({ ring }) => ring.flatMap(({ source }) => owner.get(source) ?? [])),
      ),
    }
  );
}
