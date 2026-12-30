/** The signs at the ends of a line. Each is drawn at its tip and points to the right, and is then turned. */
import { add, bearing, turned, type Point } from '../canvas/geometry';
import type { Arrow } from '../model';
import { closed, curve, ellipse, jump, mapped, open, type Path } from '../shapes/path';

type Head = {
  readonly path: (long: number) => Path;
  /** Whether it has an inside that can be filled, or one that is filled or empty whatever is said. */
  readonly fills: boolean | 'always' | 'never';
  /** How far the line stops before the tip, in lengths of the sign. */
  readonly back: number;
};
const wedge = (wide: number, notch: number): Head => ({
  path: (long) => closed([0, 0], [-long, -long * wide], [-long * notch, 0], [-long, long * wide]),
  fills: true,
  back: notch,
});
const chevron = (wide: number): Head => ({
  path: (long) => open([-long, -long * wide], [0, 0], [-long, long * wide]),
  fills: false,
  back: 0,
});
const lozenge = (wide: number): Head => ({
  path: (long) => closed([0, 0], [-long / 2, -long * wide], [-long, 0], [-long / 2, long * wide]),
  fills: true,
  back: 1,
});
/** A circle some lengths across, from some lengths before the tip on. */
const ball = (wide: number, at: number): ((long: number) => Path) => {
  const by = wide / 2;
  return (long) => ellipse(-long * (at + wide), -long * by, long * wide, long * wide);
};
const circle: Head = { path: ball(2, 0), fills: true, back: 2 };
/** Two lines through the middle of such a circle, up to its edge. */
const plus =
  (wide: number) =>
  (long: number): Path => [
    ...ball(wide, 0)(long),
    ...open([-long * wide, 0], [0, 0]),
    ...open([(-long * wide) / 2, (-long * wide) / 2], [(-long * wide) / 2, (long * wide) / 2]),
  ];

/** Three toes that spread to the tip. There and back, so that nothing between them is filled. */
const toes = (long: number): Path =>
  open([0, -long / 2], [-long, 0], [0, long / 2], [-long, 0], [0, -long / 2]);
const bar = (long: number, at: number): Path => open([at, -long / 2], [at, long / 2]);

const HEADS: Readonly<Record<string, Head>> = {
  classic: wedge(0.5, 0.75),
  classicThin: wedge(0.33, 0.75),
  block: wedge(0.5, 1),
  blockThin: wedge(0.33, 1),
  open: chevron(0.5),
  openThin: chevron(0.33),
  // Around the place where the line ends
  oval: { path: ball(1, -0.5), fills: true, back: 0.5 },
  circle,
  diamond: lozenge(0.5),
  diamondThin: lozenge(0.29),
  dash: {
    path: (long) => open([-long * 1.5, -long / 2], [-long / 2, long / 2]),
    fills: false,
    back: 0,
  },
  baseDash: { path: (long) => bar(long, 0), fills: false, back: 0 },
  // Half of an arrow: a message that nobody waits for
  async: {
    path: (long) => closed([0, 0], [-long, -long / 2], [-long, 0]),
    fills: true,
    back: 1,
  },
  openAsync: { path: (long) => open([-long, -long / 2], [0, 0]), fills: false, back: 0 },
  doubleBlock: {
    path: (long) =>
      [-long, 0].flatMap((at) =>
        mapped(wedge(0.5, 1).path(long), ({ x, y }) => ({ x: x + at, y })),
      ),
    fills: true,
    back: 2,
  },
  box: {
    path: (long) => closed([0, -long / 2], [-long, -long / 2], [-long, long / 2], [0, long / 2]),
    fills: true,
    back: 1,
  },
  // What takes in the ball of another line
  halfCircle: {
    path: (long) => [jump(0, -long), curve(-long * 1.33, -long, -long * 1.33, long, 0, long)],
    fills: false,
    back: 1,
  },
  circlePlus: { path: plus(2), fills: true, back: 2 },
  sysMLPackCont: { path: plus(1), fills: 'never', back: 1 },
  sysMLFound: { path: ball(1, 0), fills: 'always', back: 1 },
  sysMLLost: {
    path: (long) => [
      ...ball(1, 0)(long),
      ...open([-long * 1.55, -long / 2], [-long, 0], [-long * 1.55, long / 2], [-long, 0]),
    ],
    fills: 'always',
    back: 0,
  },
  cross: {
    path: (long) => [
      ...open([-long * 1.5, -long / 2], [-long / 2, long / 2]),
      ...open([-long * 1.5, long / 2], [-long / 2, -long / 2]),
    ],
    fills: false,
    back: 0,
  },
  ERone: { path: (long) => bar(long, -long / 2), fills: false, back: 0 },
  ERmandOne: {
    path: (long) => [...bar(long, -long / 2), ...bar(long, -long)],
    fills: false,
    back: 0,
  },
  ERmany: {
    path: toes,
    fills: false,
    back: 0,
  },
  manyOptional: {
    path: (long) => [...toes(long), ...ellipse(-long * 2, -long / 2, long, long)],
    fills: true,
    back: 0,
  },
  ERoneToMany: {
    path: (long) => [...toes(long), ...bar(long, -long)],
    fills: false,
    back: 0,
  },
  ERzeroToOne: {
    path: (long) => [
      ...open([-long / 2, -long / 2], [-long / 2, long / 2]),
      ...ellipse(-long * 2, -long / 2, long, long),
    ],
    fills: 'never',
    back: 0,
  },
  ERzeroToMany: {
    path: (long) => [...toes(long), ...ellipse(-long * 2, -long / 2, long, long)],
    fills: 'never',
    back: 0,
  },
};

const HALVES: ReadonlySet<string> = new Set(['async', 'openAsync']);

/** Whether there is a head of that name. */
export const isArrow = (head: string): boolean => head === 'none' || Object.hasOwn(HEADS, head);

export type DrawnArrow = {
  readonly path: Path;
  readonly fills: Head['fills'];
  readonly line: Point;
};

/**
 * The sign at `tip` for a line that comes from `from`, and the point the line itself goes to, so that it does not
 * show through an open sign. Those with a half lie on one side of
 * the line at both of its ends. Nothing for `none`; a name we do not know is drawn as the usual arrow.
 */
export function arrowAt(
  arrow: Arrow,
  tip: Point,
  from: Point,
  width: number,
  isStart = false,
): DrawnArrow | undefined {
  if (arrow.head === 'none' || arrow.head === '') return undefined;
  const head = (Object.hasOwn(HEADS, arrow.head) ? HEADS[arrow.head] : HEADS['classic']) ?? circle;
  const long = arrow.size + width;
  const angle = bearing(from, tip) - 90;
  const side = isStart && HALVES.has(arrow.head) ? -1 : 1;
  const put = ({ x, y }: Point): Point =>
    add(tip, turned({ x, y: y * side }, { x: 0, y: 0 }, angle));
  return {
    path: mapped(head.path(long), put),
    fills: head.fills,
    line: put({ x: -long * head.back, y: 0 }),
  };
}
