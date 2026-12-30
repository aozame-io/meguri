import { longestTip, type Border } from '../border';
/** The line along a way as a form of its own: as wide as that, with its ends and its corners. */
import { add, distance, minus, type Point } from '../canvas/geometry';
import { combined } from './combine';
import { type Combine, besideKnot, pathOfWay, piecesOf, type Way } from './knots';
import { pointOf, sliced, type Piece } from './meeting';
import { CLOSE, type Move, type Path } from './path';

export type StrokeLine = { readonly width: number } & Pick<Border, 'cap' | 'join' | 'tip'>;

const times = ({ x, y }: Point, by: number): Point => ({ x: x * by, y: y * by });
const unit = (way: Point): Point => {
  const long = Math.hypot(way.x, way.y);
  return long === 0 ? way : times(way, 1 / long);
};
/** To the right of a way that goes there. */
const side = ({ x, y }: Point): Point => ({ x: -y, y: x });
const turnFrom = (a: Point, b: Point): number =>
  Math.atan2(a.x * b.y - a.y * b.x, a.x * b.x + a.y * b.y);

/** Where a piece goes at its beginning and at its end. A handle may lie on its point. */
function waysOf({ curve }: Piece): readonly [Point, Point] {
  const [a] = curve;
  const d = curve[3];
  const next = curve.find((point) => distance(point, a) > 0) ?? d;
  const last = curve.findLast((point) => distance(point, d) > 0) ?? a;
  return [unit(minus(next, a)), unit(minus(d, last))];
}

/** So little does a part of a curve turn that one curve beside it is as good as the true one. */
const LITTLE = Math.PI / 6;
const DEEPEST = 6;
function gentle(piece: Piece, depth = 0): Piece[] {
  if (piece.isStraight) return [piece];
  const [start, end] = waysOf(piece);
  const middle = unit(minus(pointOf(piece, 0.51), pointOf(piece, 0.49)));
  const turn = Math.max(Math.abs(turnFrom(start, middle)), Math.abs(turnFrom(middle, end)));
  if (depth === DEEPEST || (depth > 0 && turn < LITTLE / 2)) return [piece];
  return [sliced(piece, 0, 0.5), sliced(piece, 0.5, 1)].flatMap((half) => gentle(half, depth + 1));
}

const curveTo = (one: Point, two: Point, to: Point): Move => ({ by: 'curve', one, two, to });
const lineTo = (to: Point): Move => ({ by: 'line', to });
const jumpTo = (to: Point): Move => ({ by: 'jump', to });

/** The room beside a piece on both sides of it. */
function bodyOf(piece: Piece, reach: number): Path {
  const [a, b, c, d] = piece.curve;
  const [start, end] = waysOf(piece).map(side);
  if (start === undefined || end === undefined) return [];
  const beside = (by: number): readonly [Point, Point, Point, Point] => {
    const [from, to] = [add(a, times(start, by)), add(d, times(end, by))];
    const whole = distance(a, d);
    // On the outer side of a bend all of it is longer
    const part = whole === 0 ? 1 : distance(from, to) / whole;
    return [from, add(from, times(minus(b, a), part)), add(to, times(minus(c, d), part)), to];
  };
  const [right, left] = [beside(reach), beside(-reach)];
  return piece.isStraight
    ? [jumpTo(right[0]), lineTo(right[3]), lineTo(left[3]), lineTo(left[0]), CLOSE]
    : [
        jumpTo(right[0]),
        curveTo(right[1], right[2], right[3]),
        lineTo(left[3]),
        curveTo(left[2], left[1], left[0]),
        CLOSE,
      ];
}

/** A part of a disk, from one way out of its middle around to another one. */
function sector(center: Point, from: Point, turn: number): Path {
  const steps = Math.max(1, Math.ceil(Math.abs(turn) / (Math.PI / 2)));
  const by = turn / steps;
  const bend = (4 / 3) * Math.tan(by / 4);
  const at = (i: number): Point => {
    const [sin, cos] = [Math.sin(by * i), Math.cos(by * i)];
    return { x: from.x * cos - from.y * sin, y: from.x * sin + from.y * cos };
  };
  const arcs = Array.from({ length: steps }, (_, i): Move => {
    const [start, end] = [at(i), at(i + 1)];
    return curveTo(
      add(center, add(start, times(side(start), bend))),
      add(center, add(end, times(side(end), -bend))),
      add(center, end),
    );
  });
  return [jumpTo(center), lineTo(add(center, from)), ...arcs, CLOSE];
}
/** SVG leaves the tip of a corner away that would reach farther than this. */
const LONGEST_TIP = 4;
const isTurned = (turn: number): boolean => Math.abs(turn) > 1e-3;

/** What fills the gap on the outer side of a corner. */
function cornerOf(
  at: Point,
  [came, goes]: readonly [Point, Point],
  reach: number,
  { join, tip: sharpest }: Pick<Border, 'join' | 'tip'>,
): Path[] {
  const turn = turnFrom(came, goes);
  if (!isTurned(turn)) return [];
  const out = turn > 0 ? -reach : reach;
  const [from, to] = [times(side(came), out), times(side(goes), out)];
  if (join === undefined) return [sector(at, from, turn)];
  const [start, end] = [add(at, from), add(at, to)];
  const long = 1 / Math.max(1e-6, Math.abs(Math.cos(turn / 2)));
  const tip =
    join === 'miter' && long <= (longestTip({ join, tip: sharpest }) ?? LONGEST_TIP)
      ? [lineTo(add(at, times(unit(add(from, to)), reach * long)))]
      : [];
  return [[jumpTo(at), lineTo(start), ...tip, lineTo(end), CLOSE]];
}
/** What an open way has at an end, that goes out there. */
function endOf(at: Point, out: Point, reach: number, cap: Border['cap']): Path[] {
  if (cap === undefined) return [];
  const beside = times(side(out), -reach);
  if (cap === 'round') return [sector(at, beside, Math.PI)];
  const [left, right, on] = [add(at, beside), minus(at, beside), times(out, reach)];
  return [[jumpTo(left), lineTo(add(left, on)), lineTo(add(right, on)), lineTo(right), CLOSE]];
}

function partsOf(way: Way, { width, cap, join, tip }: StrokeLine): Path[] {
  const reach = width / 2;
  const pieces = new Map(
    piecesOf(way).flatMap(({ index, from, to }) => {
      const isStraight = from.after === undefined && to.before === undefined;
      const piece: Piece = {
        curve: [from.at, from.after ?? from.at, to.before ?? to.at, to.at],
        isStraight,
      };
      return isStraight && distance(from.at, to.at) === 0 ? [] : [[index, piece] as const];
    }),
  );
  const bodies = [...pieces.values()].flatMap((piece) => {
    const parts = gentle(piece);
    return parts.map((part) => bodyOf(part, reach));
  });
  const ends = way.knots.flatMap(({ at }, i) => {
    const before = besideKnot(way, i, -1);
    const [came, goes] = [pieces.get(before ?? -1), pieces.get(i)].map(
      (piece, isNext) => piece && waysOf(piece)[isNext === 0 ? 1 : 0],
    );
    if (came !== undefined && goes !== undefined)
      return cornerOf(at, [came, goes], reach, { join, tip });
    const out = came ?? (goes && times(goes, -1));
    return out === undefined ? [] : endOf(at, out, reach, cap);
  });
  return [...bodies, ...ends];
}

/** The line itself as a filled form. */
export const strokeForm = (way: Way, line: StrokeLine): Way | undefined =>
  line.width > 0 ? combined(partsOf(way, line), 'unite') : undefined;

/** The closed form larger by so much on all sides, or smaller with less than 0. Nothing when none of it is left. */
export function grownForm(way: Way, by: number, join?: Border['join']): Way | undefined {
  if (by === 0) return way;
  const how: Combine = by > 0 ? 'unite' : 'subtract';
  return combined([pathOfWay(way), ...partsOf(way, { width: Math.abs(by) * 2, join })], how);
}
