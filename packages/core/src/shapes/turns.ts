/** Parts of an ellipse, as moves of a pen. */
import { curve, ellipse, jump, type Move, type Path } from './path';

/** Along an ellipse from one part of the turn to another, with 0 on top and clockwise. A longer way has more pieces. */
export function around(
  [cx, cy, rx, ry]: readonly [number, number, number, number],
  from: number,
  to: number,
): Move[] {
  const count = Math.max(1, Math.ceil(Math.abs(to - from) * 4));
  const step = ((to - from) * 2 * Math.PI) / count;
  const reach = (4 / 3) * Math.tan(step / 4);
  return Array.from({ length: count }, (_, i) => {
    const [a, b] = [from * 2 * Math.PI + i * step, from * 2 * Math.PI + (i + 1) * step];
    const [sa, ca, sb, cb] = [Math.sin(a), Math.cos(a), Math.sin(b), Math.cos(b)];
    return curve(
      cx + rx * (sa + reach * ca),
      cy - ry * (ca - reach * sa),
      cx + rx * (sb - reach * cb),
      cy - ry * (cb + reach * sb),
      cx + rx * sb,
      cy - ry * cb,
    );
  });
}
export const spot = (
  [cx, cy, rx, ry]: readonly [number, number, number, number],
  at: number,
): readonly [x: number, y: number] => [
  cx + rx * Math.sin(at * 2 * Math.PI),
  cy - ry * Math.cos(at * 2 * Math.PI),
];
export const whole = (w: number, h: number) => [w / 2, h / 2, w / 2, h / 2] as const;

export const half = (w: number, h: number): Path => [
  jump(0, 0),
  ...around([0, h / 2, w, h / 2], 0, 0.5),
];
export const disc = (w: number, h: number): Path => ellipse(0, 0, w, h);
