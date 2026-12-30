/** Brings boxes into rows and columns that stand roughly in some already, and leaves them where they are otherwise. */
import type { Point } from '../canvas/geometry';
import { apart } from './apart';
import type { Places, Size } from './graph';

type Axis = 'x' | 'y';
const SIDES = { x: 'width', y: 'height' } as const;
/** How much of the smaller one two may be off, and still be meant to stand in one row. */
const OFF = 0.5;

/** Those that are nearly at one height get the same, or across the same place. */
function inRows(sizes: readonly Size[], places: readonly Point[], axis: Axis): number[] {
  const side = SIDES[axis];
  const at = places.map((place) => place[axis]);
  const lengthOf = (i: number): number => sizes[i]?.[side] ?? 0;
  const rows: { members: number[]; at: number; least: number }[] = [];
  [...places.keys()]
    .toSorted((a, b) => (at[a] ?? 0) - (at[b] ?? 0))
    .forEach((i) => {
      const [here, last] = [at[i] ?? 0, rows.at(-1)];
      const least = Math.min(lengthOf(i), last?.least ?? Infinity);
      if (last === undefined || here - last.at > least * OFF) {
        rows.push({ members: [i], at: here, least: lengthOf(i) });
        return;
      }
      last.at += (here - last.at) / (last.members.length + 1);
      last.members.push(i);
      last.least = least;
    });
  const found = [...at];
  rows.forEach(({ members, at: middle }) => {
    members.forEach((i) => {
      found[i] = middle;
    });
  });
  return found;
}

/** Whole rows go on until none is closer than the gap to what stands before it. */
function spaced(sizes: readonly Size[], places: readonly Point[], axis: Axis, gap: number) {
  const other = axis === 'x' ? 'y' : 'x';
  const rows = Map.groupBy([...places.keys()], (i) => places[i]?.[axis] ?? 0);
  const found = places.map((place) => place[axis]);
  const done: number[] = [];
  let by = 0;
  [...rows.entries()]
    .toSorted(([a], [b]) => a - b)
    .forEach(([at, members]) => {
      const least = members.flatMap((i) =>
        done.flatMap((j) => {
          const [a, b, s, t] = [places[i], places[j], sizes[i], sizes[j]];
          if (a === undefined || b === undefined || s === undefined || t === undefined) return [];
          const across = (s[SIDES[other]] + t[SIDES[other]]) / 2;
          if (Math.abs(a[other] - b[other]) >= across) return [];
          return [(found[j] ?? 0) + (s[SIDES[axis]] + t[SIDES[axis]]) / 2 + gap];
        }),
      );
      by = least.reduce((most, one) => Math.max(most, one - at), by);
      members.forEach((i) => {
        found[i] = at + by;
      });
      done.push(...members);
    });
  return found;
}

export function neat(sizes: readonly Size[], from: readonly Point[], gap: number): Places {
  const [xs, ys] = [inRows(sizes, from, 'x'), inRows(sizes, from, 'y')];
  const rows = from.map((_, i): Point => ({ x: xs[i] ?? 0, y: ys[i] ?? 0 }));
  const wide = spaced(sizes, rows, 'x', gap);
  const beside = rows.map(({ y }, i): Point => ({ x: wide[i] ?? 0, y }));
  const high = spaced(sizes, beside, 'y', gap);
  // Two that stood on each other have the same place now
  return apart(
    sizes,
    beside.map(({ x }, i) => ({ x, y: high[i] ?? 0 })),
    gap,
  );
}
