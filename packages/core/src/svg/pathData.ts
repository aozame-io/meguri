/** The `d` of a path in an SVG, as moves of a pen. */
import { add, between, minus, type Point } from '../canvas/geometry';
import { arcTo } from '../shapes/arcs';
import { CLOSE, type Move } from '../shapes/path';

const ZERO: Point = { x: 0, y: 0 };
/** How many numbers each letter takes at a time. */
const TAKES: Readonly<Record<string, number>> = {
  M: 2,
  L: 2,
  H: 1,
  V: 1,
  C: 6,
  S: 4,
  Q: 4,
  T: 2,
  A: 7,
  Z: 0,
};
const NUMBER = /^[\s,]*(?<number>[-+]?(?:\d+\.?\d*|\.\d+)(?:e[-+]?\d+)?)/iu;
/** The two signs of an arc may stand without a space between them and the next number: `a1 1 0 01.5.5`. */
const SIGN = /^[\s,]*(?<number>[01])/u;

/** The numbers after a letter, up to the first thing that is none. */
function numbersAfter(text: string, isArc: boolean): number[] {
  const found: number[] = [];
  let left = text;
  // oxlint-disable-next-line no-restricted-syntax -- how long a number is depends on those before it
  for (;;) {
    const at = found.length % 7;
    const match = (isArc && (at === 3 || at === 4) ? SIGN : NUMBER).exec(left);
    if (match === null) return found;
    found.push(Number(match.groups?.['number']));
    left = left.slice(match[0].length);
  }
}

type Pen = {
  readonly at: Point;
  readonly start: Point;
  /** The last point that a curve was pulled to, which `S` and `T` go on from; and by which of the two kinds. */
  readonly pull?: { readonly to: Point; readonly by: 'cubic' | 'square' } | undefined;
};
type Step = { readonly moves: readonly Move[]; readonly pen: Pen };
const mirrored = (point: Point, around: Point): Point => minus(add(around, around), point);

/** A curve with one point that pulls it, as one with two. */
const square = (from: Point, pull: Point, to: Point): Move => ({
  by: 'curve',
  one: between(from, pull, 2 / 3),
  two: between(to, pull, 2 / 3),
  to,
});

function stepBy(letter: string, given: readonly number[], pen: Pen): Step {
  const upper = letter.toUpperCase();
  const origin = letter === upper ? ZERO : pen.at;
  const point = (i: number): Point => add(origin, { x: given[i] ?? 0, y: given[i + 1] ?? 0 });
  const to = point(given.length - 2);
  const goes = (move: Move, at: Point, pull?: Pen['pull']): Step => ({
    moves: [move],
    pen: { at, start: pen.start, pull },
  });
  const before = (by: 'cubic' | 'square'): Point =>
    pen.pull?.by === by ? mirrored(pen.pull.to, pen.at) : pen.at;
  switch (upper) {
    case 'M': {
      return { moves: [{ by: 'jump', to }], pen: { at: to, start: to } };
    }
    case 'H': {
      const next = { x: origin.x + (given[0] ?? 0), y: pen.at.y };
      return goes({ by: 'line', to: next }, next);
    }
    case 'V': {
      const next = { x: pen.at.x, y: origin.y + (given[0] ?? 0) };
      return goes({ by: 'line', to: next }, next);
    }
    case 'C':
    case 'S': {
      const [one, two] = upper === 'C' ? [point(0), point(2)] : [before('cubic'), point(0)];
      return goes({ by: 'curve', one, two, to }, to, { to: two, by: 'cubic' });
    }
    case 'Q':
    case 'T': {
      const pull = upper === 'Q' ? point(0) : before('square');
      return goes(square(pen.at, pull, to), to, { to: pull, by: 'square' });
    }
    case 'A': {
      const [rx = 0, ry = 0, turn = 0, large, clockwise] = given;
      const arc = { rx, ry, turn, large: large === 1, clockwise: clockwise === 1 };
      return { moves: arcTo(pen.at, arc, to), pen: { at: to, start: pen.start } };
    }
    case 'Z': {
      return { moves: [CLOSE], pen: { at: pen.start, start: pen.start } };
    }
    default: {
      return goes({ by: 'line', to }, to);
    }
  }
}

/** The moves, up to the first mistake, as the standard wants it. */
export function movesIn(data: string): Move[] {
  const moves: Move[] = [];
  let pen: Pen = { at: ZERO, start: ZERO };
  let isClosed = false;
  const letters = [...data.matchAll(/(?<letter>[MLHVCSQTAZ])(?<rest>[^MLHVCSQTAZ]*)/giu)];
  // oxlint-disable-next-line no-restricted-syntax -- stops at the first letter that has no sense there
  for (const { groups } of letters) {
    const letter = groups?.['letter'] ?? '';
    const takes = TAKES[letter.toUpperCase()] ?? 0;
    if (moves.length === 0 && letter.toUpperCase() !== 'M') return [];
    const all = takes === 0 ? [] : numbersAfter(groups?.['rest'] ?? '', takes === 7);
    const count = takes === 0 ? 1 : Math.floor(all.length / takes);
    if (count === 0) return moves;
    // oxlint-disable-next-line no-restricted-syntax -- each step begins where the one before ended
    for (let i = 0; i < count; i += 1) {
      // What comes after closing begins at the same point again
      if (isClosed && letter.toUpperCase() !== 'M') moves.push({ by: 'jump', to: pen.at });
      isClosed = takes === 0;
      // More points after `M` are lines
      const name = i > 0 && letter.toUpperCase() === 'M' ? (letter === 'M' ? 'L' : 'l') : letter;
      const step = stepBy(name, all.slice(i * takes, (i + 1) * takes), pen);
      moves.push(...step.moves);
      ({ pen } = step);
    }
    if (takes > 0 && all.length % takes !== 0) return moves;
  }
  return moves;
}
