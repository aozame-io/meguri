/** Broad arrows of several ways, after the numbers that files have for them: `mxgraph.arrows2.…`. Drawn by us. */
import { lengthOf, type Form, type Params } from './form';
import { closed, CLOSE, jump, line, type Path } from './path';
import { around } from './turns';

/** `dy` is how much of the height the shaft leaves free, and `dx` how long the head is. */
const shaft = (h: number, params: Params): number =>
  (Math.min(1, Math.max(0, params['dy'] ?? 0.6)) * h) / 2;
/** Of the others `dy` is half of how thick the shaft is, `dx` how long a head is, and `arrowHead` how wide. */
const measures = (params: Params, long: number, most: number) => {
  const wide = lengthOf(params, 'arrowHead', 40, most);
  return { wide, half: Math.min(wide / 2, lengthOf(params, 'dy', 10, most)), long };
};

/** A head on each side of a cross, or without the one below. */
function spread(w: number, h: number, params: Params, hasFoot: boolean): Path {
  const long = lengthOf(params, 'dx', 20, Math.min(w, h) / 2);
  const { wide, half } = measures(params, long, Math.min(w, h));
  const [x, side] = [w / 2, wide / 2];
  const y = hasFoot ? h / 2 : h - side;
  const foot: readonly (readonly [number, number])[] = hasFoot
    ? [
        [x + half, y + half],
        [x + half, h - long],
        [x + side, h - long],
        [x, h],
        [x - side, h - long],
        [x - half, h - long],
        [x - half, y + half],
      ]
    : [];
  return closed(
    [x, 0],
    [x + side, long],
    [x + half, long],
    [x + half, y - half],
    [w - long, y - half],
    [w - long, y - side],
    [w, y],
    [w - long, y + side],
    [w - long, y + half],
    ...foot,
    [long, y + half],
    [long, y + side],
    [0, y],
    [long, y - side],
    [long, y - half],
    [x - half, y - half],
    [x - half, long],
    [x - side, long],
  );
}

export const ARROW_FORMS = {
  arrow: {
    outline(w, h, params) {
      const [side, neck] = [shaft(h, params), w - lengthOf(params, 'dx', 40, w)];
      const notch = lengthOf(params, 'notch', 0, w);
      return closed(
        [0, side],
        [neck, side],
        [neck, 0],
        [w, h / 2],
        [neck, h],
        [neck, h - side],
        [0, h - side],
        [notch, h / 2],
      );
    },
  },
  twoWayArrow: {
    outline(w, h, params) {
      const [side, head] = [shaft(h, params), lengthOf(params, 'dx', 35, w / 2)];
      return closed(
        [0, h / 2],
        [head, 0],
        [head, side],
        [w - head, side],
        [w - head, 0],
        [w, h / 2],
        [w - head, h],
        [w - head, h - side],
        [head, h - side],
        [head, h],
      );
    },
  },
  bendArrow: {
    outline(w, h, params) {
      const long = lengthOf(params, 'dx', 38, w);
      const { wide, half } = measures({ arrowHead: 55, dy: 15, ...params }, long, h);
      const [y, neck] = [wide / 2, w - long];
      return closed(
        [0, y - half],
        [neck, y - half],
        [neck, 0],
        [w, y],
        [neck, wide],
        [neck, y + half],
        [2 * half, y + half],
        [2 * half, h],
        [0, h],
      );
    },
  },
  uTurnArrow: {
    outline(w, h, params) {
      const long = lengthOf(params, 'dx2', 25, w);
      const { wide, half } = measures({ arrowHead: 43, dy: 11, ...params }, long, h);
      const top = wide / 2 - half;
      // From the lower right corner back to the left, around, and to the right again
      const outer = Math.max(half, Math.min((h - top) / 2, w - long));
      const inner = Math.max(0, outer - 2 * half);
      const y = top + outer;
      return [
        jump(w, h),
        line(outer, h),
        ...around([outer, y, outer, h - y], 0.5, 1),
        line(outer, 0),
        line(Math.min(w, outer + long), wide / 2),
        line(outer, wide),
        line(outer, y - inner),
        ...around([outer, y, inner, h - y - 2 * half], 1, 0.5),
        line(w, h - 2 * half),
        CLOSE,
      ];
    },
  },
  quadArrow: { outline: (w, h, params) => spread(w, h, params, true) },
  triadArrow: { outline: (w, h, params) => spread(w, h, params, false) },
} as const satisfies Record<string, Form>;
