/** Solids, callouts and other signs of the basic kind that files ask for by name. Drawn by us. */
import { box, corners, inks, lengthOf, type Form, type Params } from './form';
import { closed, CLOSE, curve, ellipse, jump, line, open, type Move, type Path } from './path';
import { around, disc, spot } from './turns';

/** A box with a tail from its lower edge, which is as high as a fourth of the whole. */
const boxed = (w: number, h: number, by: number): Path => {
  const [low, side] = [h * 0.75, Math.min(by, w * 0.15, (h * 0.75) / 2)];
  const curved = (x: number, y: number, to: readonly [number, number]): Move[] =>
    side === 0 ? [line(x, y)] : [curve(x, y, x, y, ...to)];
  return [
    jump(side, 0),
    line(w - side, 0),
    ...curved(w, 0, [w, side]),
    line(w, low - side),
    ...curved(w, low, [w - side, low]),
    line(w * 0.45, low),
    line(w * 0.12, h),
    line(w * 0.2, low),
    line(side, low),
    ...curved(0, low, [0, low - side]),
    line(0, side),
    ...curved(0, 0, [side, 0]),
    CLOSE,
  ];
};
const CLOUD: readonly (readonly [x: number, y: number])[] = [
  [0.18, 0.2],
  [0.42, 0.08],
  [0.66, 0.1],
  [0.88, 0.24],
  [0.88, 0.5],
  [0.64, 0.64],
  [0.38, 0.65],
  [0.14, 0.52],
];
const out = (at: number, middle: number): number => middle + (at - middle) * 1.45;
/** Bows around its middle, from one of these places to the next. */
const cloud = (w: number, h: number): Path => {
  const [first] = CLOUD;
  if (first === undefined) return [];
  return [
    jump(first[0] * w, first[1] * h),
    ...CLOUD.map(([x, y], i) => {
      const [toX, toY] = CLOUD[(i + 1) % CLOUD.length] ?? first;
      return curve(
        out(x, 0.5) * w,
        out(y, 0.36) * h,
        out(toX, 0.5) * w,
        out(toY, 0.36) * h,
        toX * w,
        toY * h,
      );
    }),
    CLOSE,
  ];
};
const upperPart = (w: number, h: number) => ({ x: 0, y: 0, width: w, height: h * 0.75 });

const cube = (w: number, h: number, params: Params): number =>
  lengthOf(params, 'dx', params['size'] ?? 15, Math.min(w, h) / 2);

export const BASIC_SOLIDS = {
  shaded_cube: {
    outline(w, h, params) {
      const by = cube(w, h, params);
      return closed([0, by], [by, 0], [w, 0], [w, h - by], [w - by, h], [0, h]);
    },
    on(w, h, params) {
      const by = cube(w, h, params);
      return [
        { path: closed([w - by, by], [w, 0], [w, h - by], [w - by, h]), as: 'shade' },
        ...inks(open([0, by], [w - by, by])),
      ];
    },
  },
  cone: {
    outline(w, h) {
      const low = Math.min(h / 4, w / 8);
      return [
        jump(w / 2, 0),
        line(w, h - low),
        ...around([w / 2, h - low, w / 2, low], 0.25, 0.75),
        CLOSE,
      ];
    },
    on(w, h) {
      const low = Math.min(h / 4, w / 8);
      return [
        {
          path: [jump(0, h - low), ...around([w / 2, h - low, w / 2, low], 0.75, 1.25)],
          as: 'ink',
          pen: { dash: [3, 3] },
        },
      ];
    },
  },
  pyramid: {
    outline: corners([0.5, 0], [1, 0.8], [0.6, 1], [0, 0.85]),
    on: (w, h) => inks(open([w / 2, 0], [w * 0.6, h])),
  },
  parallelepiped: {
    outline: corners([0.3, 0], [1, 0], [0.7, 0.4], [0.7, 1], [0, 1], [0, 0.4]),
    on: (w, h) => inks(open([0, h * 0.4], [w * 0.7, h * 0.4])),
  },
  can: {
    outline(w, h) {
      const lid = Math.min(h / 6, w / 4);
      return [
        jump(0, lid),
        ...around([w / 2, lid, w / 2, lid], 0.75, 1.25),
        line(w, h - lid),
        ...around([w / 2, h - lid, w / 2, lid], 0.25, 0.75),
        CLOSE,
      ];
    },
    on(w, h) {
      const lid = Math.min(h / 6, w / 4);
      return inks([jump(w, lid), ...around([w / 2, lid, w / 2, lid], 0.25, 0.75)]);
    },
  },
  banner: {
    outline(w, h, params) {
      const [side, down] = [lengthOf(params, 'dx', 20, w / 3), lengthOf(params, 'dy', 10, h / 2)];
      return closed(
        [0, down],
        [side, down],
        [side, 0],
        [w - side, 0],
        [w - side, down],
        [w, down],
        [w - side / 2, (h + down) / 2],
        [w, h],
        [w - side, h],
        [w - side, h - down],
        [side, h - down],
        [side, h],
        [0, h],
        [side / 2, (h + down) / 2],
      );
    },
    on(w, h, params) {
      const [side, down] = [lengthOf(params, 'dx', 20, w / 3), lengthOf(params, 'dy', 10, h / 2)];
      return inks(
        open([side, down], [side, h - down]),
        open([w - side, down], [w - side, h - down]),
      );
    },
    inside(w, h, params) {
      const [side, down] = [lengthOf(params, 'dx', 20, w / 3), lengthOf(params, 'dy', 10, h / 2)];
      return { x: side, y: 0, width: w - 2 * side, height: h - down };
    },
  },
  pointed_edge: { outline: corners([0, 0], [0.9, 0], [1, 0.5], [0.9, 1], [0, 1]) },
  numbered_entry_vert: {
    outline: box,
    on: (w, h, params) => {
      const high = lengthOf(params, 'dy', 25, h);
      return inks(open([0, high], [w, high]));
    },
  },
  rectCallout: { outline: (w, h) => boxed(w, h, 0), inside: upperPart },
  roundRectCallout: {
    outline: (w, h, params) => boxed(w, h, lengthOf(params, 'size', 5, Math.min(w, h) / 2)),
    inside: upperPart,
  },
  ovalCallout3: {
    outline(w, h) {
      const oval = [w / 2, h * 0.375, w / 2, h * 0.375] as const;
      return [jump(...spot(oval, 0.65)), ...around(oval, 0.65, 1.57), line(w * 0.12, h), CLOSE];
    },
    inside: upperPart,
  },
  cloud_callout: {
    outline: (w, h) => [
      ...cloud(w, h),
      ...ellipse(w * 0.17, h * 0.76, w * 0.12, h * 0.1),
      ...ellipse(w * 0.09, h * 0.9, w * 0.07, h * 0.07),
    ],
    edge: cloud,
    inside: upperPart,
  },
  loud_callout: {
    outline: corners(
      [0.08, 0.1],
      [0.3, 0.16],
      [0.36, 0],
      [0.5, 0.15],
      [0.68, 0.02],
      [0.7, 0.18],
      [0.94, 0.08],
      [0.85, 0.28],
      [1, 0.38],
      [0.86, 0.5],
      [0.97, 0.66],
      [0.75, 0.64],
      [0.7, 0.8],
      [0.54, 0.68],
      [0.36, 0.82],
      [0.33, 0.68],
      [0.1, 1],
      [0.18, 0.62],
      [0, 0.56],
      [0.15, 0.42],
      [0, 0.26],
      [0.16, 0.25],
    ),
    inside: (w, h) => ({ x: w * 0.15, y: h * 0.18, width: w * 0.7, height: h * 0.46 }),
  },
  wave: {
    outline(w, h, params) {
      const by = Math.min(0.5, params['dy'] ?? 0.15) * h;
      return [
        jump(0, by),
        curve(w / 3, -by, (w * 2) / 3, 3 * by, w, by),
        line(w, h - by),
        curve((w * 2) / 3, h + by, w / 3, h - 3 * by, 0, h - by),
        CLOSE,
      ];
    },
  },
  circular_arrow: {
    outline: (w, h) => [
      jump(0, h),
      ...around([w * 0.43, h, w * 0.43, h], 0.75, 1.17),
      line(w, h * 0.42),
      line(w * 0.93, h * 0.95),
      line(w * 0.6, h * 0.72),
      line(w * 0.69, h * 0.64),
      ...around([w * 0.43, h, w * 0.3, h * 0.7], 1.17, 0.75),
      CLOSE,
    ],
  },
  target: {
    outline: disc,
    on: (w, h) =>
      inks(ellipse(w / 6, h / 6, (w * 2) / 3, (h * 2) / 3), ellipse(w / 3, h / 3, w / 3, h / 3)),
  },
} as const satisfies Record<string, Form>;
