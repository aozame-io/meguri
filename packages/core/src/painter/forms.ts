/** The forms of SVG as paths, and the numbers in their attributes. */
import type { Mark } from '../canvas/marks';

export type Matrix = readonly [number, number, number, number, number, number];

export function realOf(value: string | number | undefined, without = 0): number {
  const real = typeof value === 'number' ? value : Number.parseFloat(value ?? '');
  return Number.isFinite(real) ? real : without;
}

/** The second step first, and then the first. */
export const times = ([a, b, c, d, e, f]: Matrix, [g, h, i, j, k, l]: Matrix): Matrix => [
  a * g + c * h,
  b * g + d * h,
  a * i + c * j,
  b * i + d * j,
  a * k + c * l + e,
  b * k + d * l + f,
];
function stepOf(name: string, [a = 0, b, c = 0, d = 0, e = 0, f = 0]: readonly number[]): Matrix {
  if (name === 'translate') return [1, 0, 0, 1, a, b ?? 0];
  if (name === 'scale') return [a, 0, 0, b ?? a, 0, 0];
  if (name === 'matrix') return [a, b ?? 0, c, d, e, f];
  const turn = (a * Math.PI) / 180;
  if (name === 'skewX') return [1, 0, Math.tan(turn), 1, 0, 0];
  if (name === 'skewY') return [1, Math.tan(turn), 0, 1, 0, 0];
  const [cos, sin] = [Math.cos(turn), Math.sin(turn)];
  const [x, y] = [b ?? 0, c];
  return [cos, sin, -sin, cos, x - cos * x + sin * y, y - sin * x - cos * y];
}
/** `translate(1 2) rotate(30 5 5)` as one step. */
export const matrixOf = (transform: string | number | undefined): Matrix =>
  [...String(transform ?? '').matchAll(/(?<name>[a-zA-Z]+)\s*\((?<numbers>[^)]*)\)/gu)]
    .map(({ groups }) =>
      stepOf(
        groups?.['name'] ?? '',
        (groups?.['numbers'] ?? '')
          .trim()
          .split(/[\s,]+/u)
          .map(Number),
      ),
    )
    .reduce(times, [1, 0, 0, 1, 0, 0]);

export const boxOf = ({ attrs }: Mark): [x: number, y: number, width: number, height: number] => [
  realOf(attrs['x']),
  realOf(attrs['y']),
  realOf(attrs['width']),
  realOf(attrs['height']),
];

const joined = (...parts: readonly (string | number)[]): string => parts.join(' ');
function roundBox(of: Mark): string {
  const [x, y, width, height] = boxOf(of);
  const { rx, ry } = of.attrs;
  const across = Math.min(width / 2, realOf(rx ?? ry));
  const down = Math.min(height / 2, realOf(ry ?? rx));
  if (width <= 0 || height <= 0) return '';
  if (across === 0 || down === 0)
    return joined('M', x, y, 'h', width, 'v', height, 'h', -width, 'Z');
  const corner = (dx: number, dy: number): string => joined('a', across, down, 0, 0, 1, dx, dy);
  const [flat, high] = [width - 2 * across, height - 2 * down];
  return [
    joined('M', x + across, y, 'h', flat),
    corner(across, down),
    joined('v', high),
    corner(-across, down),
    joined('h', -flat),
    corner(-across, -down),
    joined('v', -high),
    corner(across, -down),
    'Z',
  ].join('');
}
function ringOf(x: number, y: number, across: number, down: number): string {
  if (across <= 0 || down <= 0) return '';
  const half = (by: number): string => joined('a', across, down, 0, 0, 1, by, 0);
  return `${joined('M', x - across, y)}${half(2 * across)}${half(-2 * across)}Z`;
}

const moved = (d: string, [a, b, c, e, x, y]: Matrix): string =>
  // `pathText` (shapes/path.ts) writes only these, each with places on the sheet
  d.replaceAll(/(?<x>-?[\d.]+(?:e-?\d+)?)[\s,]+(?<y>-?[\d.]+(?:e-?\d+)?)/gu, (_, left, top) => {
    const [across, down] = [Number(left), Number(top)];
    return joined(a * across + c * down + x, b * across + e * down + y);
  });

/** The form as a path, moved by the matrix; nothing for an element that is no form. */
export function pathIn(of: Mark, by?: Matrix): string | undefined {
  const { tag, attrs } = of;
  const real = (name: string): number => realOf(attrs[name]);
  if (tag === 'path') {
    const d = String(attrs['d'] ?? '');
    return by === undefined || attrs['transform'] === undefined ? d : moved(d, by);
  }
  if (by !== undefined && attrs['transform'] !== undefined) return undefined;
  if (tag === 'rect') return roundBox(of);
  if (tag === 'circle') return ringOf(real('cx'), real('cy'), real('r'), real('r'));
  if (tag === 'ellipse') return ringOf(real('cx'), real('cy'), real('rx'), real('ry'));
  if (tag === 'line') return joined('M', real('x1'), real('y1'), 'L', real('x2'), real('y2'));
  if (tag === 'polyline' || tag === 'polygon') {
    const points = String(attrs['points'] ?? '').trim();
    return points === '' ? '' : `M${points}${tag === 'polygon' ? 'Z' : ''}`;
  }
  return undefined;
}

/** The room of a picture in its box, as `preserveAspectRatio` says it. */
export function placed(
  [x, y, width, height]: readonly [number, number, number, number],
  fit: string,
  { naturalWidth, naturalHeight }: HTMLImageElement,
): [x: number, y: number, width: number, height: number] {
  if (fit === 'none' || naturalWidth === 0 || naturalHeight === 0) return [x, y, width, height];
  const sides = [width / naturalWidth, height / naturalHeight];
  const by = fit.endsWith('slice') ? Math.max(...sides) : Math.min(...sides);
  const [wide, high] = [naturalWidth * by, naturalHeight * by];
  return [x + (width - wide) / 2, y + (height - high) / 2, wide, high];
}
