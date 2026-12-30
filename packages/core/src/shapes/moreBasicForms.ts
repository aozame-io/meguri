/** More forms of the basic kind that files ask for by name: rectangles with other corners, frames, callouts, solids. Drawn by us. */
import { box, corners, inks, lengthOf, type Form, type Params } from './form';
import { closed, CLOSE, curve, jump, line, open, type Move, type Path } from './path';
import { around } from './turns';

const sizeOf = (w: number, h: number, params: Params, standard = 10): number =>
  lengthOf(params, 'dx', params['size'] ?? standard, Math.min(w, h) / 2);

/** How a corner is made: as it is, round, cut off, or round to the inside. */
type Corner = 'sharp' | 'round' | 'snip' | 'hollow';
const TURN: readonly (readonly [number, number])[] = [
  [1, 0],
  [0, 1],
  [-1, 0],
  [0, -1],
];
/** A rectangle, with its corners from the upper left one on. */
function cornered(w: number, h: number, by: number, all: readonly Corner[]): Path {
  const spots = [
    [0, 0],
    [w, 0],
    [w, h],
    [0, h],
  ] as const;
  const moves = spots.flatMap(([x, y], i): Move[] => {
    // Comes along the edge before this corner, and goes on along the next one
    const [inX = 0, inY = 0] = TURN[(i + 3) % 4] ?? [];
    const [outX = 0, outY = 0] = TURN[i] ?? [];
    const [from, to] = [
      [x - inX * by, y - inY * by],
      [x + outX * by, y + outY * by],
    ] as const;
    const kind = all[i] ?? 'sharp';
    if (kind === 'sharp') return [line(x, y)];
    if (kind === 'snip') return [line(...from), line(...to)];
    const near = kind === 'round' ? 0.45 : 1 - 0.45;
    const [a, b] =
      kind === 'round'
        ? [
            [x - inX * by * near, y - inY * by * near],
            [x + outX * by * near, y + outY * by * near],
          ]
        : [
            [from[0] + outX * by * near, from[1] + outY * by * near],
            [to[0] - inX * by * near, to[1] - inY * by * near],
          ];
    return [line(...from), curve(a[0] ?? x, a[1] ?? y, b[0] ?? x, b[1] ?? y, ...to)];
  });
  const [first] = moves;
  return first?.by === 'line'
    ? [{ by: 'jump', to: first.to }, ...moves.slice(1), CLOSE]
    : closed(...spots);
}
const cornerForm = (...all: readonly Corner[]): Form => ({
  outline: (w, h, params) => cornered(w, h, sizeOf(w, h, params), all),
});
/** The same path inside, the other way around, so that it is a hole. */
const holeIn = (x: number, y: number, w: number, h: number): Path =>
  closed([x, y], [x, y + h], [x + w, y + h], [x + w, y]);

export const MORE_BASIC = {
  acute_triangle: { outline: (w, h, p) => closed([w * (p['dx'] ?? 0.5), 0], [w, h], [0, h]) },
  orthogonal_triangle: { outline: corners([0, 0], [1, 1], [0, 1]) },
  obtuse_triangle: { outline: corners([0, 0], [1, 1], [0.35, 1]) },
  trapezoid: { outline: corners([0.2, 0], [0.8, 0], [1, 1], [0, 1]) },
  cross2: {
    outline(w, h, params) {
      const half = lengthOf(params, 'dx', 15, Math.min(w, h)) / 2;
      const [x, y] = [w / 2, h / 2];
      return closed(
        [x - half, 0],
        [x + half, 0],
        [x + half, y - half],
        [w, y - half],
        [w, y + half],
        [x + half, y + half],
        [x + half, h],
        [x - half, h],
        [x - half, y + half],
        [0, y + half],
        [0, y - half],
        [x - half, y - half],
      );
    },
  },
  corner_round_rect: cornerForm('round'),
  three_corner_round_rect: cornerForm('round', 'round', 'sharp', 'round'),
  diag_round_rect: cornerForm('round', 'sharp', 'round', 'sharp'),
  diag_snip_rect: cornerForm('snip', 'sharp', 'snip', 'sharp'),
  plaque: cornerForm('hollow', 'hollow', 'hollow', 'hollow'),
  plaque_frame: {
    outline: (w, h, params) =>
      cornered(w, h, sizeOf(w, h, params), ['hollow', 'hollow', 'hollow', 'hollow']),
    on(w, h) {
      const gap = Math.min(w, h) / 8;
      return inks(
        closed(
          [gap, 2 * gap],
          [2 * gap, gap],
          [w - 2 * gap, gap],
          [w - gap, 2 * gap],
          [w - gap, h - 2 * gap],
          [w - 2 * gap, h - gap],
          [2 * gap, h - gap],
          [gap, h - 2 * gap],
        ),
      );
    },
  },
  frame: {
    outline(w, h, params) {
      const wide = sizeOf(w, h, params);
      return [
        ...box(w, h),
        ...holeIn(wide, wide, Math.max(0, w - 2 * wide), Math.max(0, h - 2 * wide)),
      ];
    },
  },
  rounded_frame: {
    outline(w, h, params) {
      const wide = sizeOf(w, h, params);
      return [
        ...cornered(w, h, wide * 1.5, ['round', 'round', 'round', 'round']),
        ...holeIn(wide, wide, Math.max(0, w - 2 * wide), Math.max(0, h - 2 * wide)),
      ];
    },
  },
  frame_corner: {
    outline(w, h, params) {
      const wide = sizeOf(w, h, params);
      return closed(
        [0, 0],
        [w, 0],
        [Math.max(wide, w - wide), wide],
        [wide, wide],
        [wide, Math.max(wide, h - wide)],
        [0, h],
      );
    },
  },
  diag_stripe: {
    outline: (w, h, params) => {
      const wide = lengthOf(params, 'dx', 10, Math.min(w, h));
      return closed([w - wide, 0], [w, 0], [w, wide], [wide, h], [0, h], [0, h - wide]);
    },
  },
  half_circle: {
    outline: (w, h) => [jump(0, 0), ...around([w / 2, 0, w / 2, h], 0.75, 0.25), CLOSE],
  },
  layered_rect: {
    outline(w, h, params) {
      const gap = lengthOf(params, 'dx', 10, Math.min(w, h) / 3);
      return closed(
        [0, 0],
        [w - gap, 0],
        [w - gap, gap / 2],
        [w - gap / 2, gap / 2],
        [w - gap / 2, gap],
        [w, gap],
        [w, h],
        [gap, h],
        [gap, h - gap / 2],
        [gap / 2, h - gap / 2],
        [gap / 2, h - gap],
        [0, h - gap],
      );
    },
    on(w, h, params) {
      const gap = lengthOf(params, 'dx', 10, Math.min(w, h) / 3);
      return inks(
        open([w - gap, gap / 2], [w - gap, h - gap], [gap / 2, h - gap]),
        open([w - gap / 2, gap], [w - gap / 2, h - gap / 2], [gap, h - gap / 2]),
      );
    },
  },
  button: {
    outline: box,
    on(w, h, params) {
      const [x, y] = [sizeOf(w, h, params), sizeOf(w, h, params)];
      return [
        ...inks(closed([x, y], [w - x, y], [w - x, h - y], [x, h - y])),
        ...inks(
          open([0, 0], [x, y]),
          open([w, 0], [w - x, y]),
          open([w, h], [w - x, h - y]),
          open([0, h], [x, h - y]),
        ),
      ];
    },
  },
} as const satisfies Record<string, Form>;
