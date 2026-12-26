/** How an SVG moves, turns and pulls what is drawn in it. */
import type { Point } from '../canvas/geometry';

/** As `matrix(a b c d e f)` has it. */
export type Matrix = readonly [a: number, b: number, c: number, d: number, e: number, f: number];
export const SAME: Matrix = [1, 0, 0, 1, 0, 0];
export const shifted = (x: number, y: number): Matrix => [1, 0, 0, 1, x, y];

/** First the inner one, then the outer one. */
export const joinedWith = ([a, b, c, d, e, f]: Matrix, [g, h, i, j, k, l]: Matrix): Matrix => [
  a * g + c * h,
  b * g + d * h,
  a * i + c * j,
  b * i + d * j,
  a * k + c * l + e,
  b * k + d * l + f,
];
export const putBy =
  ([a, b, c, d, e, f]: Matrix) =>
  ({ x, y }: Point): Point => ({ x: a * x + c * y + e, y: b * x + d * y + f });

/** How much larger things are drawn, taken over both directions. */
export const growthIn = ([a, b, c, d]: Matrix): number => Math.sqrt(Math.abs(a * d - b * c));

/** What it does to a box, where that stays one: pulled along its sides, and turned. */
export function turnIn([a, b, c, d]: Matrix): { x: number; y: number; angle: number } | undefined {
  const [x, y] = [Math.hypot(a, b), Math.hypot(c, d)];
  // Its sides would lean, or it would be seen in a mirror
  if (x < 1e-9 || y < 1e-9 || Math.abs(a * c + b * d) > 1e-6 * x * y || a * d - b * c < 0)
    return undefined;
  return { x, y, angle: (Math.atan2(b, a) * 180) / Math.PI };
}

const numbers = (text: string): number[] =>
  Array.from(text.matchAll(/[-+]?(?:\d+\.?\d*|\.\d+)(?:e[-+]?\d+)?/giu), Number);
const slope = (degrees: number): number => Math.tan((degrees * Math.PI) / 180);

function stepOf(name: string, [p = 0, q, r, s = 0, t = 0, u = 0]: readonly number[]): Matrix {
  switch (name) {
    case 'matrix': {
      return [p, q ?? 0, r ?? 0, s, t, u];
    }
    case 'translate': {
      return shifted(p, q ?? 0);
    }
    case 'scale': {
      return [p, 0, 0, q ?? p, 0, 0];
    }
    case 'rotate': {
      const angle = (p * Math.PI) / 180;
      const [cos, sin] = [Math.cos(angle), Math.sin(angle)];
      const around = shifted(q ?? 0, r ?? 0);
      const back = shifted(-(q ?? 0), -(r ?? 0));
      return joinedWith(joinedWith(around, [cos, sin, -sin, cos, 0, 0]), back);
    }
    case 'skewX': {
      return [1, 0, slope(p), 1, 0, 0];
    }
    case 'skewY': {
      return [1, slope(p), 0, 1, 0, 0];
    }
    default: {
      return SAME;
    }
  }
}
/** What a `transform` says. */
export const matrixOf = (text: string | undefined): Matrix =>
  [...(text ?? '').matchAll(/(?<name>[a-z]+)\s*\((?<inside>[^)]*)\)/giu)].reduce<Matrix>(
    (all, { groups }) =>
      joinedWith(all, stepOf(groups?.['name'] ?? '', numbers(groups?.['inside'] ?? ''))),
    SAME,
  );
export { numbers as numbersIn };
