/** The outline of what a brush painted: wider where the pen was pressed harder, and round at both ends. */
import { add, distance, minus, type Point } from '../canvas/geometry';

/** Where the brush was, and half of its width there. */
export type Dab = { readonly at: Point; readonly half: number };

const ROUND = 6;
/** Half a circle around the end of a stroke, beginning at an angle. */
const capOf = ({ at, half }: Dab, from: number): Point[] =>
  Array.from({ length: ROUND - 1 }, (_, i) => {
    const angle = from - ((i + 1) / ROUND) * Math.PI;
    return { x: at.x + Math.cos(angle) * half, y: at.y + Math.sin(angle) * half };
  });

/** What lies nearer to the one before than `apart` says nothing about the way, and only trembles. */
export function thinned(dabs: readonly Dab[], apart: number): Dab[] {
  const kept: Dab[] = [];
  dabs.forEach((dab) => {
    const last = kept.at(-1);
    if (last === undefined || distance(last.at, dab.at) >= apart) kept.push(dab);
  });
  return kept;
}

/** The points around the stroke, the last of which is the first again. Nothing for a single spot. */
export function outlineOf(dabs: readonly Dab[]): Point[] | undefined {
  const [first] = dabs;
  const last = dabs.at(-1);
  if (first === undefined || last === undefined || dabs.length < 2) return undefined;
  const sides = dabs.map(({ at, half }, i) => {
    const way = minus((dabs[i + 1] ?? last).at, (dabs[i - 1] ?? first).at);
    const angle = Math.atan2(way.y, way.x) + Math.PI / 2;
    const aside = { x: Math.cos(angle) * half, y: Math.sin(angle) * half };
    return { angle, one: add(at, aside), other: minus(at, aside) };
  });
  const [begin, end] = [sides[0], sides.at(-1)];
  if (begin === undefined || end === undefined) return undefined;
  return [
    ...sides.map(({ one }) => one),
    ...capOf(last, end.angle),
    ...sides.map(({ other }) => other).toReversed(),
    ...capOf(first, begin.angle - Math.PI),
    begin.one,
  ];
}
