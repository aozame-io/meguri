/**
 * The outlines of the forms that a PowerPoint file only names: a pentagon, an arrow, a star. They are worked out here from
 * what the form is, for a shape of this size and with what was pulled at its handles.
 */
import { CLOSE, closed, ellipse, line, open, type Path } from '../shapes/path';
import {
  blockArc,
  boxWithTip,
  corners,
  cross,
  ellipseWithTip,
  goingOnFrom,
  isosceles,
  mirrored,
  pointed,
  regular,
  short,
  slanted,
  someCorners,
  star,
  trapezoid,
  TURN,
  upright,
  arrow,
  bow,
  oneBracket,
  twoBrackets,
  part,
  type Bends,
  type Corner,
  type Draw,
} from './presetParts';

const NONE = undefined;
const CLOSED: Readonly<Record<string, Draw>> = {
  triangle: isosceles,
  flowChartExtract: (w, h) => closed([w / 2, 0], [w, h], [0, h]),
  flowChartMerge: (w, h) => closed([0, 0], [w, 0], [w / 2, h]),
  rtTriangle: (w, h) => closed([0, 0], [w, h], [0, h]),
  parallelogram: slanted,
  flowChartInputOutput: (w, h) => closed([w / 5, 0], [w, 0], [(w * 4) / 5, h], [0, h]),
  trapezoid,
  flowChartManualOperation: (w, h) => closed([0, 0], [w, 0], [w * 0.8, h], [w * 0.2, h]),
  flowChartManualInput: (w, h) => closed([0, h / 5], [w, 0], [w, h], [0, h]),
  flowChartOffpageConnector: (w, h) =>
    closed([0, 0], [w, 0], [w, h * 0.8], [w / 2, h], [0, h * 0.8]),
  flowChartPunchedCard: (w, h) => closed([w / 5, 0], [w, 0], [w, h], [0, h], [0, h / 5]),
  flowChartCollate: (w, h) => closed([0, 0], [w, 0], [0, h], [w, h]),
  flowChartDelay: (w, h) => [
    ...goingOnFrom([0, 0], bow(w, h, 270 * TURN, 90 * TURN)),
    line(0, h),
    CLOSE,
  ],
  pentagon: regular(5),
  hexagon: (w, h, bend) => {
    const x = Math.min(w / 2, (short(w, h) * bend(0, 25_000)) / 100_000);
    return closed([x, 0], [w - x, 0], [w, h / 2], [w - x, h], [x, h], [0, h / 2]);
  },
  flowChartPreparation: (w, h) =>
    closed([w / 5, 0], [w * 0.8, 0], [w, h / 2], [w * 0.8, h], [w / 5, h], [0, h / 2]),
  heptagon: regular(7),
  octagon: (w, h, bend) => {
    const x = short(w, h) * part(bend(0, 29_289), 0.5);
    return corners(w, h, [x, x, x, x], false);
  },
  decagon: regular(10),
  dodecagon: regular(12),
  homePlate: pointed(false),
  chevron: pointed(true),
  plus: cross,
  mathPlus: (w, h, bend) => {
    const x = (short(w, h) * part(bend(0, 23_520))) / 2;
    const [out, up] = [w * 0.1325, h * 0.1325];
    const [cx, cy] = [w / 2, h / 2];
    const half: Corner[] = [
      [cx + x, up],
      [cx + x, cy - x],
      [w - out, cy - x],
      [w - out, cy + x],
      [cx + x, cy + x],
      [cx + x, h - up],
    ];
    return closed(...half, ...half.map(([a, b]): Corner => [w - a, h - b]));
  },
  mathMinus: (w, h, bend) => {
    const [x, y] = [w * 0.1325, (h * part(bend(0, 23_520))) / 2];
    return closed([x, h / 2 - y], [w - x, h / 2 - y], [w - x, h / 2 + y], [x, h / 2 + y]);
  },
  corner: (w, h, bend) => {
    const [y, x] = [0, 1].map((at) => short(w, h) * part(bend(at, 50_000)));
    return closed([0, 0], [x ?? 0, 0], [x ?? 0, h - (y ?? 0)], [w, h - (y ?? 0)], [w, h], [0, h]);
  },
  star4: star(4, 12_500),
  star5: star(5, 19_098),
  star6: star(6, 28_868),
  star7: star(7, 34_601),
  star8: star(8, 37_500),
  star10: star(10, 42_533),
  star12: star(12, 37_500),
  star16: star(16, 37_500),
  star24: star(24, 37_500),
  star32: star(32, 37_500),
  rightArrow: arrow(false),
  leftArrow: mirrored(arrow(false), true),
  downArrow: upright(arrow(false)),
  upArrow: mirrored(upright(arrow(false)), false),
  leftRightArrow: arrow(true),
  upDownArrow: upright(arrow(true)),
  snip1Rect: someCorners(false, [NONE, 0, NONE, NONE]),
  snip2SameRect: someCorners(false, [0, 0, 1, 1]),
  snip2DiagRect: someCorners(false, [0, 1, 0, 1], [0, 16_667]),
  round1Rect: someCorners(true, [NONE, 0, NONE, NONE]),
  round2SameRect: someCorners(true, [0, 0, 1, 1]),
  round2DiagRect: someCorners(true, [0, 1, 0, 1]),
  wedgeRectCallout: boxWithTip,
  wedgeRoundRectCallout: boxWithTip,
  wedgeEllipseCallout: ellipseWithTip,
  donut: (w, h, bend) => {
    const thick = short(w, h) * part(bend(0, 25_000), 0.5);
    return [...ellipse(0, 0, w, h), ...ellipse(thick, thick, w - 2 * thick, h - 2 * thick)];
  },
  frame: (w, h, bend) => {
    const x = short(w, h) * part(bend(0, 12_500), 0.5);
    return [
      ...closed([0, 0], [w, 0], [w, h], [0, h]),
      ...closed([x, x], [w - x, x], [w - x, h - x], [x, h - x]),
    ];
  },
  pie: (w, h, bend) => [...bow(w, h, bend(0, 0), bend(1, 270 * TURN)), line(w / 2, h / 2), CLOSE],
  chord: (w, h, bend) => [...bow(w, h, bend(0, 45 * TURN), bend(1, 270 * TURN)), CLOSE],
  blockArc,
};

/** Those that are only a line, with nothing in them. */
const OPEN: Readonly<Record<string, Draw>> = {
  line: (w, h) => open([0, 0], [w, h]),
  lineInv: (w, h) => open([0, h], [w, 0]),
  arc: (w, h, bend) => bow(w, h, bend(0, 270 * TURN), bend(1, 0)),
  leftBracket: oneBracket(false),
  rightBracket: mirrored(oneBracket(false), true),
  leftBrace: oneBracket(true),
  rightBrace: mirrored(oneBracket(true), true),
  bracketPair: twoBrackets(false),
  bracePair: twoBrackets(true),
};

export type Preset = {
  readonly path: Path;
  readonly isOpen: boolean;
  /** What is filled of one that is only a line around a part of something. */
  readonly inside?: Path;
};
/** Nothing for a form that is not known here. */
export function presetOf(name: string, w: number, h: number, bend: Bends): Preset | undefined {
  if (Object.hasOwn(CLOSED, name)) {
    const path = CLOSED[name]?.(w, h, bend);
    return path && { path, isOpen: false };
  }
  const path = Object.hasOwn(OPEN, name) ? OPEN[name]?.(w, h, bend) : undefined;
  if (path === undefined) return undefined;
  if (name.startsWith('line')) return { path, isOpen: true };
  const isTwo = name.endsWith('Pair');
  const inside =
    name === 'arc'
      ? [...path, line(w / 2, h / 2), CLOSE]
      : isTwo
        ? closed([0, 0], [w, 0], [w, h], [0, h])
        : [...path, CLOSE];
  return { path, isOpen: true, inside };
}
