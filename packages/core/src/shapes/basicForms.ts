/** Forms of the basic kind that files of diagrams.net ask for by name: stars, signs and pieces of a ring. Drawn by us. */
import { corners, ink, inks, lengthOf, type Form, type Params } from './form';
import { closed, CLOSE, curve, ellipse, jump, line, type Move, type Path } from './path';
import { around, disc, spot, whole } from './turns';

type Corner = readonly [x: number, y: number];

/** Points around the middle, every other one nearer to it when `inner` says so. They fill the box. */
function rays(w: number, h: number, count: number, inner = 1): Path {
  const all = inner === 1 ? count : count * 2;
  const spots = Array.from({ length: all }, (_, i): Corner => {
    const [sine, cosine] = [Math.sin((i / all) * 2 * Math.PI), Math.cos((i / all) * 2 * Math.PI)];
    const far = inner !== 1 && i % 2 === 1 ? inner : 1;
    return [sine * far, -cosine * far];
  });
  const [xs, ys] = [spots.map(([x]) => x), spots.map(([, y]) => y)];
  const [left, top] = [Math.min(...xs), Math.min(...ys)];
  const [wide, high] = [Math.max(...xs) - left, Math.max(...ys) - top];
  return closed(
    ...spots.map(([x, y]) => [((x - left) / wide) * w, ((y - top) / high) * h] as const),
  );
}
/** From where to where a piece of a cake goes, as parts of the turn. */
function piece(params: Params, start: number, end: number): [number, number] {
  const [from, to] = [params['startAngle'] ?? start, params['endAngle'] ?? end].map(
    (at) => ((at % 1) + 1) % 1,
  );
  return [from ?? 0, (to ?? 0) <= (from ?? 0) ? (to ?? 0) + 1 : (to ?? 0)];
}
function ring(w: number, h: number, wide: number): Path {
  const inner = [w / 2, h / 2, Math.max(0, w / 2 - wide), Math.max(0, h / 2 - wide)] as const;
  // The other way around, so that it is a hole
  return [...disc(w, h), jump(...spot(inner, 0)), ...around(inner, 1, 0), CLOSE];
}

export const BASIC = {
  '4_point_star_2': { outline: (w, h) => rays(w, h, 4, 0.4) },
  '6_point_star': { outline: (w, h) => rays(w, h, 6, 0.58) },
  '8_point_star': { outline: (w, h) => rays(w, h, 8, 0.6) },
  sun: {
    outline: (w, h) => rays(w, h, 16, 0.7),
    on: (w, h) => inks(ellipse(w * 0.2, h * 0.2, w * 0.6, h * 0.6)),
  },
  pentagon: { outline: (w, h) => rays(w, h, 5) },
  octagon2: {
    outline(w, h, params) {
      const cut = lengthOf(params, 'dx', 15, Math.min(w, h) / 2);
      return closed(
        [cut, 0],
        [w - cut, 0],
        [w, cut],
        [w, h - cut],
        [w - cut, h],
        [cut, h],
        [0, h - cut],
        [0, cut],
      );
    },
  },
  x: {
    outline: corners(
      [0.2, 0],
      [0.5, 0.3],
      [0.8, 0],
      [1, 0.2],
      [0.7, 0.5],
      [1, 0.8],
      [0.8, 1],
      [0.5, 0.7],
      [0.2, 1],
      [0, 0.8],
      [0.3, 0.5],
      [0, 0.2],
    ),
  },
  tick: { outline: corners([0, 0.6], [0.15, 0.45], [0.38, 0.68], [0.86, 0], [1, 0.12], [0.4, 1]) },
  flash: {
    outline: corners(
      [0.45, 0],
      [1, 0.32],
      [0.72, 0.44],
      [0.95, 0.68],
      [0.75, 0.74],
      [1, 1],
      [0.36, 0.76],
      [0.52, 0.68],
      [0.2, 0.5],
      [0.42, 0.4],
      [0, 0.18],
    ),
  },
  heart: {
    outline: (w, h) => [
      jump(w / 2, h),
      curve(w * 0.2, h * 0.75, 0, h * 0.55, 0, h * 0.3),
      curve(0, -h * 0.08, w * 0.42, -h * 0.1, w / 2, h * 0.22),
      curve(w * 0.58, -h * 0.1, w, -h * 0.08, w, h * 0.3),
      curve(w, h * 0.55, w * 0.8, h * 0.75, w / 2, h),
      CLOSE,
    ],
  },
  moon: {
    outline: (w, h) => [
      jump(w, h * 0.12),
      curve(w * 0.35, -h * 0.18, 0, h * 0.2, 0, h / 2),
      curve(0, h * 0.8, w * 0.35, h * 1.18, w, h * 0.88),
      curve(w * 0.35, h * 0.85, w * 0.35, h * 0.15, w, h * 0.12),
      CLOSE,
    ],
  },
  drop: {
    outline: (w, h) => [
      jump(w / 2, 0),
      curve(w * 0.62, h * 0.25, w, h * 0.45, w, h * 0.68),
      curve(w, h * 1.1, 0, h * 1.1, 0, h * 0.68),
      curve(0, h * 0.45, w * 0.38, h * 0.25, w / 2, 0),
      CLOSE,
    ],
  },
  cone2: {
    outline: (w, h) => [
      jump(w / 2, 0),
      line(w, h * 0.88),
      ...around([w / 2, h * 0.88, w / 2, h * 0.12], 0.25, 0.75),
      CLOSE,
    ],
  },
  smiley: {
    outline: disc,
    on: (w, h) => [
      { path: ellipse(w * 0.28, h * 0.28, w * 0.1, h * 0.12), as: 'solid' },
      { path: ellipse(w * 0.62, h * 0.28, w * 0.1, h * 0.12), as: 'solid' },
      ink([
        jump(w * 0.25, h * 0.65),
        curve(w * 0.38, h * 0.85, w * 0.62, h * 0.85, w * 0.75, h * 0.65),
      ]),
    ],
  },
  no_symbol: {
    outline(w, h) {
      // Two openings, with a bar between them from the upper left to the lower right
      const inner = [w / 2, h / 2, w * 0.36, h * 0.36] as const;
      const opening = (at: number): Move[] => [
        jump(...spot(inner, at - 0.06)),
        ...around(inner, at - 0.06, at - 0.44),
        CLOSE,
      ];
      return [...disc(w, h), ...opening(0.375), ...opening(0.875)];
    },
    edge: disc,
  },
  donut: {
    outline: (w, h, params) => ring(w, h, lengthOf(params, 'dx', 25, Math.min(w, h) / 2)),
    edge: disc,
  },
  pie: {
    outline(w, h, params) {
      const [from, to] = piece(params, 0.2, 0.9);
      return [
        jump(w / 2, h / 2),
        line(...spot(whole(w, h), from)),
        ...around(whole(w, h), from, to),
        CLOSE,
      ];
    },
  },
  arc: {
    isBare: true,
    outline: disc,
    on(w, h, params) {
      const [from, to] = piece(params, 0.3, 0.1);
      return inks([jump(...spot(whole(w, h), from)), ...around(whole(w, h), from, to)]);
    },
  },
  partConcEllipse: {
    outline(w, h, params) {
      const [from, to] = piece(params, 0.25, 0.1);
      const left = 1 - Math.min(1, Math.max(0, params['arcWidth'] ?? 0.5));
      const inner = [w / 2, h / 2, (w / 2) * left, (h / 2) * left] as const;
      return [
        jump(...spot(whole(w, h), from)),
        ...around(whole(w, h), from, to),
        line(...spot(inner, to)),
        ...around(inner, to, from),
        CLOSE,
      ];
    },
  },
  wave2: {
    outline(w, h, params) {
      const deep = Math.min(1, Math.max(0, params['dy'] ?? 0.3)) * h;
      return [
        jump(0, deep / 2),
        curve(w / 3, -deep * 0.9, (w * 2) / 3, deep * 1.9, w, deep / 2),
        line(w, h - deep / 2),
        curve((w * 2) / 3, h + deep * 0.9, w / 3, h - deep * 1.9, 0, h - deep / 2),
        CLOSE,
      ];
    },
  },
} as const satisfies Record<string, Form>;
