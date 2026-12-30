/** The signs at the ends of a line. Each is drawn at its tip and points to the right, and is then turned. */
import { add, bearing, turned, type Point } from '../canvas/geometry';
import type { Arrow } from '../model';
import { closed, curve, ellipse, jump, mapped, open, ROUND, type Path } from '../shapes/path';

type Head = {
  readonly path: (long: number) => Path;
  /** Whether it has an inside that can be filled. */
  readonly fills: boolean;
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
  path: (long) => closed([0, 0], [-long, -long * wide], [-long * 2, 0], [-long, long * wide]),
  fills: true,
  back: 2,
});
const circle: Head = {
  path: (long) => ellipse(-long, -long / 2, long, long),
  fills: true,
  back: 1,
};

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
  oval: circle,
  circle,
  diamond: lozenge(0.6),
  diamondThin: lozenge(0.35),
  dash: { path: (long) => bar(long, 0), fills: false, back: 0 },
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
    path: (long) => [
      jump(0, -long / 2),
      curve(-long / 1.5, -long / 2, -long / 1.5, long / 2, 0, long / 2),
    ],
    fills: false,
    back: ROUND * 0.9,
  },
  circlePlus: {
    path: (long) => [
      ...circle.path(long),
      ...open([-long, 0], [0, 0]),
      ...open([-long / 2, -long / 2], [-long / 2, long / 2]),
    ],
    fills: true,
    back: 1,
  },
  cross: {
    path: (long) => [
      ...open([-long, -long / 2], [0, long / 2]),
      ...open([-long, long / 2], [0, -long / 2]),
    ],
    fills: false,
    back: 0,
  },
  ERone: { path: (long) => open([-long, -long / 2], [-long, long / 2]), fills: false, back: 0 },
  ERmandOne: {
    path: (long) => [
      ...open([-long, -long / 2], [-long, long / 2]),
      ...open([-long * 1.6, -long / 2], [-long * 1.6, long / 2]),
    ],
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
      ...open([-long * 0.6, -long / 2], [-long * 0.6, long / 2]),
      ...ellipse(-long * 2, -long / 2, long, long),
    ],
    fills: true,
    back: 0,
  },
  ERzeroToMany: {
    path: (long) => [...toes(long), ...ellipse(-long * 2, -long / 2, long, long)],
    fills: true,
    back: 0,
  },
};

/** Whether there is a head of that name. */
export const isArrow = (head: string): boolean => head === 'none' || Object.hasOwn(HEADS, head);

export type DrawnArrow = { readonly path: Path; readonly fills: boolean; readonly line: Point };

/**
 * The sign at `tip` for a line that comes from `from`, and the point the line itself goes to, so that it does not
 * show through an open sign. Nothing for `none`; a name we do not know is drawn as the usual arrow.
 */
export function arrowAt(
  arrow: Arrow,
  tip: Point,
  from: Point,
  width: number,
): DrawnArrow | undefined {
  if (arrow.head === 'none' || arrow.head === '') return undefined;
  const head = (Object.hasOwn(HEADS, arrow.head) ? HEADS[arrow.head] : HEADS['classic']) ?? circle;
  const long = arrow.size + width;
  const angle = bearing(from, tip) - 90;
  const put = (point: Point): Point => add(tip, turned(point, { x: 0, y: 0 }, angle));
  return {
    path: mapped(head.path(long), put),
    fills: head.fills,
    line: put({ x: -long * head.back, y: 0 }),
  };
}
