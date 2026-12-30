/** Single arrows with other tails, and boxes that point: `mxgraph.arrows2.…` in files. Drawn by us. */
import { lengthOf, type Form, type Params } from './form';
import { closed, curve, jump, line, CLOSE, type Path } from './path';

type Spot = readonly [x: number, y: number];
const measured = (w: number, h: number, params: Params) => ({
  /** How much is free over the shaft, where the head begins, and how deep the tail is. */
  side: (Math.min(1, Math.max(0, params['dy'] ?? 0.6)) * h) / 2,
  neck: w - lengthOf(params, 'dx', 40, w),
  notch: lengthOf(params, 'notch', 0, w / 2),
});
const headed = (w: number, h: number, params: Params, tail: readonly Spot[]): Path => {
  const { side, neck } = measured(w, h, params);
  return closed([neck, side], [neck, 0], [w, h / 2], [neck, h], [neck, h - side], ...tail);
};

/** How far the arrows go beyond the box: with one at both ends there has to be room between them. */
const reachOf = (w: number, h: number, params: Params, sides: ReadonlySet<string>): number => {
  const across = w * (sides.has('left') && sides.has('right') ? 0.35 : 0.6);
  const down = h * (sides.has('up') && sides.has('down') ? 0.35 : 0.6);
  const most = Math.min(
    sides.has('left') || sides.has('right') ? across : h,
    sides.has('up') || sides.has('down') ? down : w,
  );
  return lengthOf(params, 'notch', 40, most);
};
/** A box of which some sides have an arrow: the box is what is left of the whole. */
function pointing(w: number, h: number, params: Params, sides: ReadonlySet<string>): Path {
  const [least, half] = [Math.min(w, h), lengthOf(params, 'dy', 10, Math.min(w, h) / 2)];
  const [long, wide] = [
    Math.min(lengthOf(params, 'dx', 20, least / 2), reachOf(w, h, params, sides)),
    lengthOf(params, 'arrowHead', 10, least / 2),
  ];
  const out = reachOf(w, h, params, sides);
  const [x0, x1] = [sides.has('left') ? out : 0, sides.has('right') ? w - out : w];
  const [y0, y1] = [sides.has('up') ? out : 0, sides.has('down') ? h - out : h];
  const [x, y] = [(x0 + x1) / 2, (y0 + y1) / 2];
  const far = half + wide;
  /** An arrow away from the box, seen as if it went up from (0, 0). */
  const arrow = (put: (along: number, away: number) => Spot): Spot[] => [
    put(-half, 0),
    put(-half, out - long),
    put(-far, out - long),
    put(0, out),
    put(far, out - long),
    put(half, out - long),
    put(half, 0),
  ];
  return closed(
    [x0, y0],
    ...(sides.has('up') ? arrow((a, b) => [x + a, y0 - b]) : []),
    [x1, y0],
    ...(sides.has('right') ? arrow((a, b) => [x1 + b, y + a]) : []),
    [x1, y1],
    ...(sides.has('down') ? arrow((a, b) => [x - a, y1 + b]) : []),
    [x0, y1],
    ...(sides.has('left') ? arrow((a, b) => [x0 - b, y - a]) : []),
  );
}
const callout = (...names: readonly string[]): Form => {
  const sides = new Set(names);
  return {
    outline: (w, h, params) => pointing(w, h, params, sides),
    inside(w, h, params) {
      const out = reachOf(w, h, params, sides);
      const [x, y] = [sides.has('left') ? out : 0, sides.has('up') ? out : 0];
      return {
        x,
        y,
        width: Math.max(0, w - x - (sides.has('right') ? out : 0)),
        height: Math.max(0, h - y - (sides.has('down') ? out : 0)),
      };
    },
  };
};

export const MORE_ARROWS = {
  stylisedArrow: {
    outline(w, h, params) {
      const { side, neck, notch } = measured(w, h, params);
      const thin = side + (h / 2 - side) * 0.4;
      return headed(w, h, params, [
        [0, h - thin],
        [notch, h / 2],
        [0, thin],
      ]).map((move, i) => (i === 0 ? jump(neck, side) : move));
    },
  },
  sharpArrow: {
    outline(w, h, params) {
      const { side, neck, notch } = measured(w, h, params);
      const back = neck - (w - neck) * 0.3;
      return closed(
        [0, side],
        [neck, side],
        [back, 0],
        [w - (w - neck) * 0.4, 0],
        [w, h / 2],
        [w - (w - neck) * 0.4, h],
        [back, h],
        [neck, h - side],
        [0, h - side],
        [notch, h / 2],
      );
    },
  },
  sharpArrow2: {
    outline(w, h, params) {
      const { side, neck, notch } = measured(w, h, params);
      const back = neck - (w - neck) * 0.4;
      return closed(
        [0, side],
        [neck, side],
        [back, 0],
        [w, h / 2],
        [back, h],
        [neck, h - side],
        [0, h - side],
        [notch, h / 2],
      );
    },
  },
  tailedArrow: {
    outline(w, h, params) {
      const { side, notch } = measured(w, h, params);
      const [flare, long] = [side * 0.5, notch === 0 ? Math.min(w / 4, 25) : notch];
      return headed(w, h, params, [
        [long + flare, h - side],
        [long, h - flare],
        [0, h - flare],
        [long * 0.6, h / 2],
        [0, flare],
        [long, flare],
        [long + flare, side],
      ]);
    },
  },
  tailedNotchedArrow: {
    outline(w, h, params) {
      const { side } = measured(w, h, params);
      const long = lengthOf(params, 'notch', 20, w / 3);
      return headed(w, h, params, [
        [2 * long, h - side],
        [long, h],
        [0, h],
        [long, h / 2],
        [0, 0],
        [long, 0],
        [2 * long, side],
      ]);
    },
  },
  stripedArrow: {
    outline(w, h, params) {
      const { side } = measured(w, h, params);
      const step = lengthOf(params, 'notch', 25, w / 2) / 5;
      const bar = (x: number, wide: number): Path =>
        closed([x, side], [x + wide, side], [x + wide, h - side], [x, h - side]);
      return [
        ...headed(w, h, params, [
          [step * 5, h - side],
          [step * 5, side],
        ]),
        ...bar(0, step),
        ...bar(step * 2, step * 2),
      ];
    },
  },
  jumpInArrow: {
    outline(w, h, params) {
      const { neck } = measured(w, h, params);
      const [wide, thick] = [
        lengthOf(params, 'arrowHead', 55, h),
        lengthOf(params, 'dy', 15, h / 2),
      ];
      const y = wide / 2;
      return [
        jump(neck, 0),
        line(w, y),
        line(neck, wide),
        line(neck, y + thick),
        curve(neck * 0.45, y + thick, 0, h * 0.8, 0, h),
        curve(0, h * 0.4, neck * 0.4, y - thick, neck, y - thick),
        CLOSE,
      ];
    },
  },
  wedgeArrow: { outline: (w, h) => closed([0, h], [w, h * 0.3], [w * 0.9, 0]) },
  calloutArrow: callout('right'),
  calloutDoubleArrow: callout('left', 'right'),
  calloutDouble90Arrow: callout('right', 'down'),
  calloutTriadArrow: callout('left', 'right', 'up'),
  calloutQuadArrow: callout('left', 'right', 'up', 'down'),
  bendDoubleArrow: {
    outline(w, h, params) {
      const [long, wide] = [
        lengthOf(params, 'dx', 25, Math.min(w, h) / 2),
        lengthOf(params, 'arrowHead', 40, Math.min(w, h)),
      ];
      const [half, side] = [Math.min(wide / 2, lengthOf(params, 'dy', 15, wide / 2)), wide / 2];
      return closed(
        [w - long, 0],
        [w, side],
        [w - long, wide],
        [w - long, side + half],
        [side + half, side + half],
        [side + half, h - long],
        [wide, h - long],
        [side, h],
        [0, h - long],
        [side - half, h - long],
        [side - half, side - half],
        [w - long, side - half],
      );
    },
  },
} as const satisfies Record<string, Form>;
