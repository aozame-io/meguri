/** Points on a curve that is given by control points, each with a weight, and by its knots. */
import type { Point } from '../canvas/geometry';

export type Control = Point & { readonly weight: number };

/** The point at a place among the knots, by de Boor's way. */
function pointAt(
  controls: readonly Control[],
  knots: readonly number[],
  degree: number,
  t: number,
): Point {
  let span = degree;
  // oxlint-disable-next-line no-restricted-syntax -- stops at the span that holds the place
  while (span < controls.length - 1 && (knots[span + 1] ?? 0) <= t) span += 1;
  let points = Array.from({ length: degree + 1 }, (_, i) => {
    const { x, y, weight } = controls[span - degree + i] ?? { x: 0, y: 0, weight: 1 };
    return { x: x * weight, y: y * weight, weight };
  });
  // oxlint-disable-next-line no-restricted-syntax -- each round begins with the points of the one before
  for (let round = 1; round <= degree; round += 1) {
    const next = [...points];
    // oxlint-disable-next-line no-restricted-syntax -- from the end, by the degree of the curve
    for (let i = degree; i >= round; i -= 1) {
      const from = knots[span - degree + i] ?? 0;
      const to = knots[span + 1 + i - round] ?? 0;
      const part = to === from ? 0 : (t - from) / (to - from);
      const [a, b] = [points[i - 1], points[i]];
      if (a === undefined || b === undefined) continue;
      next[i] = {
        x: a.x + (b.x - a.x) * part,
        y: a.y + (b.y - a.y) * part,
        weight: a.weight + (b.weight - a.weight) * part,
      };
    }
    points = next;
  }
  const { x, y, weight } = points[degree] ?? { x: 0, y: 0, weight: 1 };
  return weight === 0 ? { x, y } : { x: x / weight, y: y / weight };
}

const PIECES = 12;
/** The curve as points close to each other, without its first one. */
export function pointsOf(
  controls: readonly Control[],
  known: readonly number[],
  degree: number,
): Point[] {
  const count = controls.length;
  if (count < 2) return [];
  const order = Math.max(1, Math.min(degree, count - 1, 25));
  const knots = known.slice(0, count + order + 1);
  // The last knot is said once, and stands for all that are left
  // oxlint-disable-next-line no-restricted-syntax -- fills up to the length that the curve needs
  while (knots.length < count + order + 1) knots.push(knots.at(-1) ?? 0);
  const [from, to] = [knots[order] ?? 0, knots[count] ?? 0];
  if (!(to > from)) return controls.slice(1).map(({ x, y }) => ({ x, y }));
  const steps = Math.min(600, (count - order) * PIECES);
  const last = controls.at(-1) ?? { x: 0, y: 0 };
  return Array.from({ length: steps }, (_, i) =>
    i === steps - 1
      ? { x: last.x, y: last.y }
      : pointAt(controls, knots, order, from + ((to - from) * (i + 1)) / steps),
  );
}
