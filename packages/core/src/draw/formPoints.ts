/** The points of the forms of SVG, for a form that has to go through each of them another way. */
import type { Point } from '../canvas/geometry';
import type { Mark } from '../canvas/marks';
import { realOf } from '../painter/forms';
import { ellipse, open, type Move, type Path } from '../shapes/path';

const TOKEN = /[MLCHVZ]|-?(?:\d+\.?\d*|\.\d+)(?:e-?\d+)?/gu;
const COUNTS: Readonly<Record<string, number>> = { M: 2, L: 2, C: 6, H: 1, V: 1, Z: 0 };
/** What the drawing itself writes. Nothing for a path with other letters in it. */
function movesIn(d: string): Move[] | undefined {
  if (/[^MLCHVZe\d\s,.-]/u.test(d)) return undefined;
  const moves: Move[] = [];
  let [letter, now]: [string, Point] = ['M', { x: 0, y: 0 }];
  let held: number[] = [];
  const take = (): void => {
    const [a = 0, b = 0, c = 0, e = 0, f = 0, g = 0] = held;
    held = [];
    if (letter === 'C') {
      now = { x: f, y: g };
      moves.push({ by: 'curve', one: { x: a, y: b }, two: { x: c, y: e }, to: now });
      return;
    }
    now =
      letter === 'H' ? { x: a, y: now.y } : letter === 'V' ? { x: now.x, y: a } : { x: a, y: b };
    moves.push({ by: letter === 'M' ? 'jump' : 'line', to: now });
    if (letter === 'M') letter = 'L';
  };
  [...d.matchAll(TOKEN)].forEach(([token]) => {
    if (COUNTS[token] !== undefined) {
      letter = token;
      held = [];
      if (token === 'Z') moves.push({ by: 'close' });
      return;
    }
    held.push(Number(token));
    if (held.length === COUNTS[letter]) take();
  });
  return moves;
}

const PIECES = 4;
const between = (from: Point, to: Point, t: number): Point => ({
  x: from.x + (to.x - from.x) * t,
  y: from.y + (to.y - from.y) * t,
});
/** A curve in several, as one that is seen from aslant is no curve of the same kind. */
export function inPieces(path: readonly Move[]): Path {
  let from: Point = { x: 0, y: 0 };
  let first = from;
  return path.flatMap((move): Move[] => {
    const start = from;
    if (move.by === 'close') {
      from = first;
      return [move];
    }
    from = move.to;
    if (move.by === 'jump') first = move.to;
    if (move.by !== 'curve') return [move];
    let left: readonly [Point, Point, Point, Point] = [start, move.one, move.two, move.to];
    return Array.from({ length: PIECES }, (_, i): Move => {
      const t = 1 / (PIECES - i);
      const [a, b, c, d] = left;
      const [ab, bc, cd] = [between(a, b, t), between(b, c, t), between(c, d, t)];
      const [abc, bcd] = [between(ab, bc, t), between(bc, cd, t)];
      const at = between(abc, bcd, t);
      left = [at, bcd, cd, d];
      return { by: 'curve', one: ab, two: abc, to: at };
    });
  });
}
export const putBy = (path: Path, to: (at: Point) => Point): Path =>
  path.map((move): Move => {
    if (move.by === 'close') return move;
    if (move.by === 'curve')
      return { by: 'curve', one: to(move.one), two: to(move.two), to: to(move.to) };
    return { ...move, to: to(move.to) };
  });

export function formIn({ tag, attrs }: Mark): Path | undefined {
  const real = (name: string): number => realOf(attrs[name]);
  if (tag === 'path') return movesIn(String(attrs['d'] ?? ''));
  if (tag === 'line') return open([real('x1'), real('y1')], [real('x2'), real('y2')]);
  if (tag === 'circle' || tag === 'ellipse') {
    const [rx, ry] = tag === 'circle' ? [real('r'), real('r')] : [real('rx'), real('ry')];
    return ellipse(real('cx') - rx, real('cy') - ry, 2 * rx, 2 * ry);
  }
  if (tag !== 'rect' || attrs['rx'] !== undefined || attrs['ry'] !== undefined) return undefined;
  const [x, y, w, h] = [real('x'), real('y'), real('width'), real('height')];
  return [...open([x, y], [x + w, y], [x + w, y + h], [x, y + h]), { by: 'close' }];
}
