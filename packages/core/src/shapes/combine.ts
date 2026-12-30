/**
 * Forms put together, cut out of each other, or left where they overlap. All outlines are cut where they meet; of each
 * piece the places right beside it on both sides say whether it is an edge of what comes out, and the edges are joined to
 * rings again. The curves stay curves.
 */
import { distance, minus, type Point } from '../canvas/geometry';
import { back, cutUp, knotsOf, lengthOf, once, ringsOf, sizeOf, tidied, type Cut } from './cuts';
import { isInside, nearFor, outlineOf, type Outline } from './inside';
import type { Combine, Way } from './knots';
import { pointOf, type Piece } from './meeting';
import type { Path } from './path';

/** What is left, by the forms that a place lies in. The first one is what the others are cut out of. */
const RULES: Readonly<Record<Combine, (inside: readonly boolean[]) => boolean>> = {
  unite: (inside) => inside.includes(true),
  subtract: ([first = false, ...others]) => first && !others.includes(true),
  intersect: (inside) => !inside.includes(false),
  exclude: (inside) => inside.filter(Boolean).length % 2 === 1,
};

/** The pieces of closed rings. An open one is closed, as filling it does, unless only its line is meant. */
export function piecesIn(path: Path, isShut = true): Piece[] {
  const pieces: Piece[] = [];
  let [start, at]: Point[] = [];
  const straight = (from: Point, to: Point): void => {
    if (distance(from, to) > 0) pieces.push({ curve: [from, from, to, to], isStraight: true });
  };
  const close = (): void => {
    if (at !== undefined && start !== undefined) straight(at, start);
    at = start;
  };
  path.forEach((move) => {
    if (move.by === 'close') close();
    else if (move.by === 'jump') {
      if (isShut) close();
      start = move.to;
      at = start;
    } else {
      const from = at ?? move.to;
      if (move.by === 'curve')
        pieces.push({ curve: [from, move.one, move.two, move.to], isStraight: false });
      else straight(from, move.to);
      at = move.to;
    }
  });
  if (isShut) close();
  return pieces;
}

/** The cuts that are an edge of the result, each with what is filled on its right side. */
function edgesOf(
  cuts: readonly Cut[],
  outlines: readonly Outline[],
  isFilled: (inside: readonly boolean[]) => boolean,
  near: number,
): Cut[] {
  return [...once(cuts, near)].flatMap(([cut, gap]): Cut[] => {
    const middle = pointOf(cut.piece, 0.5);
    const along = minus(pointOf(cut.piece, 0.51), pointOf(cut.piece, 0.49));
    const long = Math.hypot(along.x, along.y);
    if (long === 0) return [];
    // Close by, as there may be little between two edges, but beyond all of those that count as one
    const by = Math.max(near * 0.01, gap * 3) / long;
    const [right = false, left = false] = [by, -by].map((away) => {
      const point = { x: middle.x - along.y * away, y: middle.y + along.x * away };
      return isFilled(outlines.map((outline) => isInside(outline, point)));
    });
    return right === left ? [] : [right ? cut : back(cut)];
  });
}

function tried(forms: readonly (readonly Piece[])[], how: Combine, near: number) {
  return ringsOf(edgesOf(cutUp(forms.flat(), near), forms.map(outlineOf), RULES[how], near));
}

/** One form of several, on the same sheet. `undefined` when nothing is left. */
export function combined(paths: readonly Path[], how: Combine): Way | undefined {
  const forms = paths.map((path) => piecesIn(path));
  const near = nearFor(forms.flat());
  // Edges that are nearly on each other may need a coarser look
  const found =
    tried(forms, how, near) ?? tried(forms, how, near * 9) ?? tried(forms, how, near / 9);
  const rings = (found ?? [])
    .map((ring) => ({ ring, size: sizeOf(ring) }))
    // Slivers between edges that are all but on each other
    .filter(({ ring, size }) => Math.abs(size) > near * lengthOf(ring))
    .toSorted((a, b) => b.size - a.size)
    .map(({ ring }) => knotsOf(tidied(ring)));
  if (rings.length === 0) return undefined;
  let start = 0;
  const starts = rings.slice(0, -1).map((ring) => (start += ring.length));
  return { knots: rings.flat(), closed: true, ...(starts.length === 0 ? {} : { starts }) };
}
