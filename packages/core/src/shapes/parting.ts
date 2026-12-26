/** Ways taken apart and put together: cut at a point, joined at their ends, or in dashes. */
import { distance, type Point } from '../canvas/geometry';
import { piecesOf, spansOf, withoutKnot, type Knot, type Way } from './knots';
import { pointOf, sliced, type Piece } from './meeting';

/** Each ring as a way of its own. */
export const ringsOfWay = (way: Way): Way[] =>
  spansOf(way).map(([from, to]) => ({ knots: way.knots.slice(from, to), closed: way.closed }));
/** One way of such rings again. */
export function ringed(rings: readonly Way[]): Way | undefined {
  const [first] = rings;
  if (first === undefined) return undefined;
  let start = 0;
  const starts = rings.slice(0, -1).map(({ knots }) => (start += knots.length));
  return {
    knots: rings.flatMap(({ knots }) => knots),
    closed: first.closed,
    ...(starts.length === 0 ? {} : { starts }),
  };
}

/** The curve between two neighbors. */
export function curvesOf(way: Way): Piece[] {
  return piecesOf(way).map(({ from, to }) => ({
    curve: [from.at, from.after ?? from.at, to.before ?? to.at, to.at],
    isStraight: from.after === undefined && to.before === undefined,
  }));
}
/** An open way along such curves, each of which begins where the last one ends. */
export function wayAlong(curves: readonly Piece[]): Way {
  const knots = curves.map(({ curve, isStraight }, i): Knot => {
    const last = curves[i - 1];
    return {
      at: curve[0],
      ...(last === undefined || last.isStraight ? {} : { before: last.curve[2] }),
      ...(isStraight ? {} : { after: curve[1] }),
    };
  });
  const last = curves.at(-1);
  if (last === undefined) return { knots, closed: false };
  const end = { at: last.curve[3], ...(last.isStraight ? {} : { before: last.curve[2] }) };
  return { knots: [...knots, end], closed: false };
}

const begun = ({ at, after }: Knot): Knot => ({ at, ...(after === undefined ? {} : { after }) });
const ended = ({ at, before }: Knot): Knot => ({
  at,
  ...(before === undefined ? {} : { before }),
});
/** A closed way open at that point, or an open one in two. Nothing at an end, or for a form of several rings. */
export function cutWay(way: Way, index: number): Way[] | undefined {
  const { knots, closed, starts } = way;
  const knot = knots[index];
  if (knot === undefined || starts !== undefined) return undefined;
  const [before, after] = [knots.slice(0, index), knots.slice(index + 1)];
  if (closed) return [{ knots: [begun(knot), ...after, ...before, ended(knot)], closed: false }];
  if (before.length === 0 || after.length === 0) return undefined;
  return [
    { knots: [...before, ended(knot)], closed: false },
    { knots: [begun(knot), ...after], closed: false },
  ];
}

/** Without several of its points. Nothing when too few are left. */
export const withoutKnots = (way: Way, indexes: readonly number[]): Way | undefined => {
  const held = new Set(indexes);
  const rings = ringsOfWay(way);
  let start = 0;
  const left = rings.flatMap((ring) => {
    const from = start;
    start += ring.knots.length;
    const gone = ring.knots.flatMap((_, i) => (held.has(from + i) ? [i] : []));
    if (ring.knots.length - gone.length < 2) return [];
    return gone.reduceRight<Way>((all, i) => withoutKnot(all, i) ?? all, ring);
  });
  return ringed(left);
};

const turnedBack = ({ knots }: Way): Way => ({
  knots: knots
    .map(({ at, before, after }) => ({
      ...begun({ at, after: before }),
      ...ended({ at, before: after }),
    }))
    .toReversed(),
  closed: false,
});
/** Ends as near as this are one point. */
const SAME = 0.01;
/** One way after the other. Between ends that lie apart it goes straight. */
function linked(one: Way, two: Way): Way {
  const [last, first] = [one.knots.at(-1), two.knots[0]];
  if (last === undefined || first === undefined || distance(last.at, first.at) > SAME)
    return { knots: [...one.knots, ...two.knots], closed: false };
  const met = { ...ended(last), ...begun({ ...first, at: last.at }) };
  return { knots: [...one.knots.slice(0, -1), met, ...two.knots.slice(1)], closed: false };
}
const gapOf = (one: Way, two: Way): number => {
  const [last, first] = [one.knots.at(-1), two.knots[0]];
  return last === undefined || first === undefined ? Infinity : distance(last.at, first.at);
};
/** Open ways made one, always at the ends that are the closest. It closes where its own ends meet. */
export function joinedWays(ways: readonly Way[]): Way | undefined {
  const [first, ...others] = ways;
  if (first === undefined) return undefined;
  const left = new Set(others);
  const whole = others.reduce((all) => {
    const [next] = [...left]
      .flatMap((way) =>
        [
          [all, way],
          [all, turnedBack(way)],
          [way, all],
          [turnedBack(way), all],
        ].flatMap(([one, two]) =>
          one === undefined || two === undefined ? [] : [{ way, one, two, gap: gapOf(one, two) }],
        ),
      )
      .toSorted((a, b) => a.gap - b.gap);
    if (next === undefined) return all;
    left.delete(next.way);
    return linked(next.one, next.two);
  }, first);
  const [start, end] = [whole.knots[0], whole.knots.at(-1)];
  if (start === undefined || end === undefined || whole.knots.length < 3) return whole;
  if (distance(start.at, end.at) > SAME) return whole;
  return {
    knots: [{ ...begun(start), ...ended({ ...end, at: start.at }) }, ...whole.knots.slice(1, -1)],
    closed: true,
  };
}

const PARTS = 32;
/** How long a piece is up to each of its parts. */
function lengthsOf(piece: Piece): number[] {
  let [long, last]: [number, Point] = [0, piece.curve[0]];
  return Array.from({ length: PARTS + 1 }, (_, i) => {
    const at = pointOf(piece, i / PARTS);
    long += distance(last, at);
    last = at;
    return long;
  });
}
/** How far along a piece that length of it ends. */
function reached(lengths: readonly number[], long: number): number {
  const next = lengths.findIndex((one) => one >= long);
  if (next === -1) return 1;
  if (next === 0) return 0;
  const [from, to] = [lengths[next - 1] ?? 0, lengths[next] ?? 0];
  return (next - 1 + (long - from) / (to - from)) / PARTS;
}
/** What is seen of a way with dashes: lengths that are drawn and left out in turn, as SVG counts them. */
export function dashedWays(way: Way, dash: readonly number[]): Way[] {
  const lengths = dash.length % 2 === 0 ? dash : [...dash, ...dash];
  const whole = lengths.reduce((sum, long) => sum + long, 0);
  if (!(whole > 0)) return ringsOfWay(way);
  return ringsOfWay(way).flatMap((ring) => {
    let before = 0;
    const pieces = curvesOf(ring).map((piece) => {
      const parts = lengthsOf(piece);
      const from = before;
      before += parts.at(-1) ?? 0;
      return { piece, parts, from, to: before };
    });
    const turns = Array.from({ length: Math.ceil(before / whole) }, (_, i) => i * whole);
    const drawn = turns.flatMap((turn) => {
      let at = turn;
      return lengths.flatMap((long, i) => {
        const from = at;
        at += long;
        return i % 2 === 0 && from < before ? [[from, Math.min(at, before)] as const] : [];
      });
    });
    return drawn.flatMap(([from, to]) => {
      const curves = pieces
        .filter((one) => one.to > from && one.from < to)
        .map((one) => {
          const start = from <= one.from ? 0 : reached(one.parts, from - one.from);
          const end = to >= one.to ? 1 : reached(one.parts, to - one.from);
          return sliced(one.piece, start, end);
        });
      return curves.length === 0 ? [] : [wayAlong(curves)];
    });
  });
}
