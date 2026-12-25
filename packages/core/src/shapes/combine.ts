/**
 * Forms put together, cut out of each other, or left where they overlap. All outlines are cut where they meet; of each
 * piece the places right beside it on both sides say whether it is an edge of what comes out, and the edges are joined to
 * rings again. The curves stay curves.
 */
import { distance, minus, type Point } from '../canvas/geometry';
import { isInside, nearFor, outlineOf, type Outline } from './inside';
import type { Knot, Way } from './knots';
import { crossesItself, meetings, nearest, pointOf, sliced, type Piece } from './meeting';
import type { Path } from './path';

export const COMBINES = ['unite', 'subtract', 'intersect', 'exclude'] as const;
export type Combine = (typeof COMBINES)[number];
/** What is left, by the forms that a place lies in. The first one is what the others are cut out of. */
const RULES: Readonly<Record<Combine, (inside: readonly boolean[]) => boolean>> = {
  unite: (inside) => inside.includes(true),
  subtract: ([first = false, ...others]) => first && !others.includes(true),
  intersect: (inside) => !inside.includes(false),
  exclude: (inside) => inside.filter(Boolean).length % 2 === 1,
};

/** The pieces of closed rings. An open one is closed, as filling it does. */
export function piecesIn(path: Path): Piece[] {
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
      close();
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
  close();
  return pieces;
}

/** A part of a piece, from one place where something meets it to the next. */
type Cut = {
  readonly source: Piece;
  readonly from: number;
  readonly to: number;
  readonly piece: Piece;
  readonly start: Point;
  readonly end: Point;
};

/** Gives points that are all but the same one place. */
function gathering(near: number): (point: Point) => Point {
  const places: Point[] = [];
  return (point) => {
    const known = places.find((place) => distance(place, point) <= near);
    if (known === undefined) places.push(point);
    return known ?? point;
  };
}

function cutUp(pieces: readonly Piece[], near: number): Cut[] {
  const place = gathering(near * 2);
  pieces.forEach(({ curve }) => {
    place(curve[0]);
  });
  const cuts = pieces.map((piece) => [...crossesItself(piece)]);
  pieces.forEach((one, i) => {
    pieces.slice(i + 1).forEach((other, past) => {
      const met = meetings(one, other, near);
      cuts[i]?.push(...met.map(([t]) => t));
      cuts[i + 1 + past]?.push(...met.map(([, t]) => t));
    });
  });
  return pieces.flatMap((source, i) => {
    const stops = [0, ...(cuts[i] ?? []).toSorted((a, b) => a - b), 1];
    const found: Cut[] = [];
    let from = 0;
    let start = place(source.curve[0]);
    stops.forEach((to) => {
      const end = place(pointOf(source, to));
      if (to <= from) return;
      const piece = sliced(source, from, to);
      const [, one, two] = piece.curve;
      // A piece may come back to where it began, as a loop does
      const isLoop = Math.max(distance(one, start), distance(two, start)) > near * 8;
      if (end === start && !isLoop) return;
      found.push({ source, from, to, piece, start, end });
      [from, start] = [to, end];
    });
    return found;
  });
}

/** How far apart two cuts are, whichever way they go. Nothing when they do not go from one place to the same other. */
function apart(a: Cut, b: Cut): number | undefined {
  const isAlong = a.start === b.start && a.end === b.end;
  if (!isAlong && (a.start !== b.end || a.end !== b.start)) return undefined;
  return Math.max(...[0.25, 0.5, 0.75].map((t) => nearest(b.piece, pointOf(a.piece, t)).away));
}

const back = (cut: Cut): Cut => {
  const [a, b, c, d] = cut.piece.curve;
  return {
    source: cut.source,
    from: cut.to,
    to: cut.from,
    piece: { ...cut.piece, curve: [d, c, b, a] },
    start: cut.end,
    end: cut.start,
  };
};

/** Each cut once, and how far apart those are that are the same but for how exact a number is. */
function once(cuts: readonly Cut[], near: number): Map<Cut, number> {
  const found = new Map<Cut, number>();
  const byEnd = new Map<Point, Cut[]>();
  cuts.forEach((cut) => {
    const others = byEnd.get(cut.start) ?? [];
    const known = others.find((one) => (apart(one, cut) ?? Infinity) <= near * 8);
    if (known !== undefined) {
      found.set(known, Math.max(found.get(known) ?? 0, apart(known, cut) ?? 0));
      return;
    }
    found.set(cut, 0);
    new Set([cut.start, cut.end]).forEach((end) => {
      byEnd.set(end, [...(byEnd.get(end) ?? []), cut]);
    });
  });
  return found;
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

const angle = (from: Point, to: Point): number => Math.atan2(to.y - from.y, to.x - from.x);
/** The way on from the end of a cut that keeps closest to what is filled, so that rings only touch each other. */
function nextOf(cut: Cut, open: readonly Cut[]): Cut | undefined {
  const [first, ...others] = open;
  if (others.length === 0) return first;
  const came = angle(cut.end, pointOf(cut.piece, 0.95));
  const turn = (one: Cut): number => {
    const by = came - angle(one.start, pointOf(one.piece, 0.05));
    const whole = 2 * Math.PI;
    const turned = ((by % whole) + whole) % whole;
    return turned < 1e-6 ? whole : turned;
  };
  return open.toSorted((a, b) => turn(a) - turn(b))[0];
}

/** Nothing when an edge is missing: then the outlines lie too close to each other to say what is what. */
function ringsOf(edges: readonly Cut[]): Cut[][] | undefined {
  const left = new Map<Point, Cut[]>();
  edges.forEach((edge) => {
    left.set(edge.start, [...(left.get(edge.start) ?? []), edge]);
  });
  const take = (cut: Cut): void => {
    left.set(
      cut.start,
      (left.get(cut.start) ?? []).filter((one) => one !== cut),
    );
  };
  const rings: Cut[][] = [];
  // oxlint-disable-next-line no-restricted-syntax -- stops when a ring cannot be closed, and takes edges that later ones look for
  for (const edge of edges) {
    if (left.get(edge.start)?.includes(edge) !== true) continue;
    const ring = [edge];
    take(edge);
    let last = edge;
    // oxlint-disable-next-line no-restricted-syntax -- goes from edge to edge until the ring is closed
    while (last.end !== edge.start) {
      const next = nextOf(last, left.get(last.end) ?? []);
      if (next === undefined) return undefined;
      take(next);
      ring.push(next);
      last = next;
    }
    rings.push(ring);
  }
  return rings;
}

/** Two cuts of one piece that follow each other are one again. */
function joined(a: Cut, b: Cut): Cut | undefined {
  if (a.start === b.end) return undefined;
  if (a.source === b.source && a.to === b.from && a.from < a.to === b.from < b.to) {
    const [from, to] = [Math.min(a.from, b.to), Math.max(a.from, b.to)];
    const whole = { ...a, from, to, piece: sliced(a.source, from, to) };
    return a.from < b.to
      ? { ...whole, end: b.end }
      : back({ ...whole, start: b.end, end: a.start });
  }
  if (!a.piece.isStraight || !b.piece.isStraight) return undefined;
  const [one, two] = [minus(a.end, a.start), minus(b.end, b.start)];
  const long = Math.hypot(one.x, one.y) * Math.hypot(two.x, two.y);
  const isStraightOn =
    Math.abs(one.x * two.y - one.y * two.x) < long * 1e-4 && one.x * two.x + one.y * two.y > 0;
  if (!isStraightOn) return undefined;
  const piece: Piece = { curve: [a.start, a.start, b.end, b.end], isStraight: true };
  return { source: piece, from: 0, to: 1, piece, start: a.start, end: b.end };
}
function tidied(ring: readonly Cut[]): Cut[] {
  const found: Cut[] = [];
  ring.forEach((cut) => {
    const last = found.at(-1);
    const whole = last === undefined ? undefined : joined(last, cut);
    if (whole === undefined) found.push(cut);
    else found[found.length - 1] = whole;
  });
  const [first, last] = [found[0], found.at(-1)];
  const whole =
    first === undefined || last === undefined || found.length < 3 ? undefined : joined(last, first);
  return whole === undefined ? found : [whole, ...found.slice(1, -1)];
}

function knotsOf(ring: readonly Cut[]): Knot[] {
  const knots = ring.map((cut, i): Knot => {
    const last = ring.at(i - 1) ?? cut;
    return {
      at: cut.start,
      ...(last.piece.isStraight ? {} : { before: last.piece.curve[2] }),
      ...(cut.piece.isStraight ? {} : { after: cut.piece.curve[1] }),
    };
  });
  const [only] = ring;
  if (only === undefined || knots.length > 1) return knots;
  // One curve that comes back to its beginning needs a second point
  const halves = [sliced(only.piece, 0, 0.5), sliced(only.piece, 0.5, 1)];
  return halves.map(({ curve }, i) => ({
    at: curve[0],
    before: halves[1 - i]?.curve[2],
    after: curve[1],
  }));
}

/** What a ring takes up; what lies in it is on the right of its way. */
const sizeOf = (ring: readonly Cut[]): number => {
  const points = ring.flatMap(({ piece }) => [0, 0.25, 0.5, 0.75].map((t) => pointOf(piece, t)));
  return points.reduce((sum, a, i) => {
    const b = points[(i + 1) % points.length] ?? a;
    return sum + (a.x * b.y - b.x * a.y) / 2;
  }, 0);
};

const lengthOf = (ring: readonly Cut[]): number =>
  ring.reduce((sum, { start, end, piece }) => {
    const middle = pointOf(piece, 0.5);
    return sum + distance(start, middle) + distance(middle, end);
  }, 0);

function tried(forms: readonly (readonly Piece[])[], how: Combine, near: number) {
  return ringsOf(edgesOf(cutUp(forms.flat(), near), forms.map(outlineOf), RULES[how], near));
}

/** One form of several, on the same sheet. `undefined` when nothing is left. */
export function combined(paths: readonly Path[], how: Combine): Way | undefined {
  const forms = paths.map(piecesIn);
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
