/** What the forms that a PowerPoint file only names are made of: corners, points around an ellipse, arrows and bows. */
import type { Point } from '../canvas/geometry';
import { sweep } from '../shapes/arcs';
import { CLOSE, closed, jump, line, type Path } from '../shapes/path';

/** The numbers by which a form is bent, from the first on, in parts of 100,000 or of a degree. */
export type Bends = (at: number, standard: number) => number;
export type Draw = (w: number, h: number, bend: Bends) => Path;
export type Corner = readonly [number, number];

export const part = (value: number, most = 1): number =>
  Math.min(most, Math.max(0, value / 100_000));
export const short = (w: number, h: number): number => Math.min(w, h);

/** Corners that are cut off or round, from the upper left one on. */
export function corners(w: number, h: number, by: readonly number[], isRound: boolean): Path {
  const [a = 0, b = 0, c = 0, d = 0] = by.map((one) => Math.min(one, short(w, h) / 2));
  const at = (x: number, y: number, r: number, from: number, to: Corner): Path =>
    r === 0
      ? [line(...to)]
      : isRound
        ? sweep({ x, y }, { x: r, y: r }, 0, { from: (from * Math.PI) / 2, by: Math.PI / 2 })
        : [line(...to)];
  return [
    jump(a, 0),
    line(w - b, 0),
    ...at(w - b, b, b, 3, [w, b]),
    line(w, h - c),
    ...at(w - c, h - c, c, 0, [w - c, h]),
    line(d, h),
    ...at(d, h - d, d, 1, [0, h - d]),
    line(0, a),
    ...at(a, a, a, 2, [a, 0]),
    CLOSE,
  ];
}

/** As many points as that on an ellipse, the first at the top. */
const around = (count: number, middle: Point, size: Point): Corner[] =>
  Array.from({ length: count }, (_, i): Corner => {
    const angle = (2 * Math.PI * i) / count - Math.PI / 2;
    return [middle.x + size.x * Math.cos(angle), middle.y + size.y * Math.sin(angle)];
  });
/** Pulled so that the outermost points touch the edges of the box. */
function filling(points: readonly Corner[], w: number, h: number): Corner[] {
  const [xs, ys] = [points.map(([x]) => x), points.map(([, y]) => y)];
  const [left, top] = [Math.min(...xs), Math.min(...ys)];
  const [wide, high] = [Math.max(...xs) - left, Math.max(...ys) - top];
  return points.map(([x, y]) => [((x - left) / wide) * w, ((y - top) / high) * h]);
}
const CENTER: Point = { x: 0, y: 0 };
export const regular =
  (count: number): Draw =>
  (w, h) =>
    closed(...filling(around(count, CENTER, { x: 1, y: 1 }), w, h));
export const star =
  (count: number, standard: number): Draw =>
  (w, h, bend) => {
    const inner = part(bend(0, standard), 0.5) * 2;
    const points = around(count * 2, CENTER, { x: 1, y: 1 }).map(([x, y], i): Corner =>
      i % 2 === 0 ? [x, y] : [x * inner, y * inner],
    );
    return closed(...filling(points, w, h));
  };

/** An arrow to the right, with a second head on its left or without. */
export const arrow =
  (isBoth: boolean): Draw =>
  (w, h, bend) => {
    const head = Math.min(isBoth ? w / 2 : w, (short(w, h) * bend(1, 50_000)) / 100_000);
    const edge = (h * (1 - part(bend(0, 50_000)))) / 2;
    const right: Corner[] = [
      [w - head, edge],
      [w - head, 0],
      [w, h / 2],
      [w - head, h],
      [w - head, h - edge],
    ];
    const left: Corner[] = right.map(([x, y]) => [w - x, h - y]);
    return closed(
      ...right,
      ...(isBoth
        ? left
        : ([
            [0, h - edge],
            [0, edge],
          ] as const)),
    );
  };
const swap = ({ x, y }: Point): Point => ({ x: y, y: x });
const turnedOver = (path: Path, put: (point: Point) => Point): Path =>
  path.map((move) =>
    move.by === 'close'
      ? move
      : move.by === 'curve'
        ? { by: 'curve', one: put(move.one), two: put(move.two), to: put(move.to) }
        : { by: move.by, to: put(move.to) },
  );
/** The same form lying the other way. */
export const upright =
  (draw: Draw): Draw =>
  (w, h, bend) =>
    turnedOver(draw(h, w, bend), swap);
export const mirrored =
  (draw: Draw, isAcross: boolean): Draw =>
  (w, h, bend) =>
    turnedOver(draw(w, h, bend), ({ x, y }) => (isAcross ? { x: w - x, y } : { x, y: h - y }));

export const TURN = 60_000;
/** Around the ellipse in the box from one angle to another, clockwise. */
export function bow(w: number, h: number, from: number, to: number, inside = 0): Path {
  const by = ((((to - from) / TURN) % 360) + 360) % 360 || 360;
  const size = { x: w / 2 - inside, y: h / 2 - inside };
  const start = ((from / TURN) * Math.PI) / 180;
  // An angle is that of the way out from the middle, which a flat ellipse meets elsewhere than a circle
  const on = (angle: number): number =>
    Math.atan2(size.x * Math.sin(angle), size.y * Math.cos(angle));
  const [a, b] = [on(start), on(start + (by * Math.PI) / 180)];
  const whole = (((b - a) % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI) || 2 * Math.PI;
  const center = { x: w / 2, y: h / 2 };
  return [
    jump(center.x + size.x * Math.cos(a), center.y + size.y * Math.sin(a)),
    ...sweep(center, size, 0, { from: a, by: whole }),
  ];
}
const goingOn = ([start, ...rest]: Path): Path =>
  start === undefined || start.by === 'close' ? rest : [line(start.to.x, start.to.y), ...rest];
/** The same way from its end to its beginning. */
const backwards = (path: Path): Path => {
  const moves = path.filter((move) => move.by !== 'close').toReversed();
  const [last] = moves;
  if (last === undefined) return [];
  return [
    jump(last.to.x, last.to.y),
    ...moves.flatMap((move, i): Path => {
      const next = moves[i + 1];
      if (next === undefined) return [];
      return move.by === 'curve'
        ? [{ by: 'curve', one: move.two, two: move.one, to: next.to }]
        : [{ by: 'line', to: next.to }];
    }),
  ];
};

export const blockArc: Draw = (w, h, bend) => {
  const [from, to] = [bend(0, 180 * TURN), bend(1, 0)];
  const thick = short(w, h) * part(bend(2, 25_000), 0.5);
  const inner = backwards(bow(w, h, from, to, thick));
  return [...bow(w, h, from, to), ...goingOn(inner), CLOSE];
};

/** A box or an ellipse with a tip that points somewhere. */
const tipOf = (w: number, h: number, bend: Bends): Point => ({
  x: w / 2 + (w * bend(0, -20_833)) / 100_000,
  y: h / 2 + (h * bend(1, 62_500)) / 100_000,
});
export const boxWithTip: Draw = (w, h, bend) => {
  const tip = tipOf(w, h, bend);
  const [across, down] = [tip.x / w - 0.5, tip.y / h - 0.5];
  const isAbove = Math.abs(down) >= Math.abs(across);
  const at = (isAbove ? across : down) < 0 ? [1 / 6, 5 / 12] : [7 / 12, 5 / 6];
  const [near = 0, far = 0] = at;
  const point: Corner = [tip.x, tip.y];
  const side = isAbove ? (down < 0 ? 'top' : 'bottom') : across < 0 ? 'left' : 'right';
  const tips: Readonly<Record<string, Corner[]>> = {
    top: [[w * near, 0], point, [w * far, 0]],
    right: [[w, h * near], point, [w, h * far]],
    bottom: [[w * far, h], point, [w * near, h]],
    left: [[0, h * far], point, [0, h * near]],
  };
  const when = (name: string): Corner[] => (name === side ? (tips[name] ?? []) : []);
  return closed(
    [0, 0],
    ...when('top'),
    [w, 0],
    ...when('right'),
    [w, h],
    ...when('bottom'),
    [0, h],
    ...when('left'),
  );
};
export const ellipseWithTip: Draw = (w, h, bend) => {
  const tip = tipOf(w, h, bend);
  const angle = (Math.atan2(tip.y - h / 2, tip.x - w / 2) * 180) / Math.PI;
  const rest = bow(w, h, (angle + 11) * TURN, (angle - 11) * TURN);
  return [...rest, line(tip.x, tip.y), CLOSE];
};

export const cross: Draw = (w, h, bend) => {
  const x = short(w, h) * part(bend(0, 25_000), 0.5);
  const right: Corner[] = [
    [w - x, 0],
    [w - x, x],
    [w, x],
    [w, h - x],
    [w - x, h - x],
    [w - x, h],
  ];
  return closed(...right, ...right.map(([a, b]): Corner => [w - a, h - b]));
};
/** A bracket that opens to the right, with ends as high as `r`. A curly one has its tip at `middle`. */
function bracket(w: number, h: number, r: number, middle?: number): Path {
  const quarter = (x: number, y: number, wide: number, from: number, by: number): Path =>
    sweep({ x, y }, { x: wide, y: r }, 0, { from: from * Math.PI, by: by * Math.PI });
  if (middle === undefined)
    return [jump(w, h), ...quarter(w, h - r, w, 0.5, 0.5), line(0, r), ...quarter(w, r, w, 1, 0.5)];
  return [
    jump(w, h),
    ...quarter(w, h - r, w / 2, 0.5, 0.5),
    line(w / 2, middle + r),
    ...quarter(0, middle + r, w / 2, 0, -0.5),
    ...quarter(0, middle - r, w / 2, 0.5, -0.5),
    line(w / 2, r),
    ...quarter(w, r, w / 2, 1, 0.5),
  ];
}
export const oneBracket =
  (isCurly: boolean): Draw =>
  (w, h, bend) => {
    const r = Math.min(h / 4, short(w, h) * part(bend(0, 8333), 0.5));
    return bracket(w, h, r, isCurly ? h * part(bend(1, 50_000)) : undefined);
  };
export const twoBrackets =
  (isCurly: boolean): Draw =>
  (w, h, bend) => {
    const r = Math.min(h / 4, short(w, h) * part(bend(0, isCurly ? 8333 : 16_667), 0.25));
    const left = isCurly ? bracket(2 * r, h, r, h / 2) : bracket(r, h, r);
    return [...left, ...turnedOver(left, ({ x, y }) => ({ x: w - x, y }))];
  };

/** Which number of the form each corner goes by, from the upper left one on; and what those are when nothing is said. */
export const someCorners =
  (
    isRound: boolean,
    order: readonly (number | undefined)[],
    standard: readonly [number, number] = [16_667, 0],
  ): Draw =>
  (w, h, bend) => {
    const all = order.map((which) =>
      which === undefined ? 0 : short(w, h) * part(bend(which, standard[which] ?? 0), 0.5),
    );
    return corners(w, h, all, isRound);
  };
export const isosceles: Draw = (w, h, bend) =>
  closed([w * part(bend(0, 50_000)), 0], [w, h], [0, h]);
export const slanted: Draw = (w, h, bend) => {
  const x = Math.min(w, (short(w, h) * bend(0, 25_000)) / 100_000);
  return closed([x, 0], [w, 0], [w - x, h], [0, h]);
};
export const trapezoid: Draw = (w, h, bend) => {
  const x = Math.min(w / 2, (short(w, h) * bend(0, 25_000)) / 100_000);
  return closed([x, 0], [w - x, 0], [w, h], [0, h]);
};
export const pointed =
  (isNotched: boolean): Draw =>
  (w, h, bend) => {
    const x = Math.min(w, (short(w, h) * bend(0, 50_000)) / 100_000);
    const notch: Corner[] = isNotched ? [[x, h / 2]] : [];
    return closed([0, 0], [w - x, 0], [w, h / 2], [w - x, h], [0, h], ...notch);
  };

export const goingOnFrom = (from: Corner, path: Path): Path => [jump(...from), ...goingOn(path)];
