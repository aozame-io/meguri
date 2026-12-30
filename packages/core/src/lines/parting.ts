/** Lines that would lie on each other, given places beside each other. Each keeps that, so it is done once: when things are laid out. */
import type { ThingId } from '../brands';
import { boxFrom, type Box, type Point } from '../canvas/geometry';
import { sceneOf, type Laid } from '../draw/scene';
import { guessed } from '../draw/text';
import type { Line, Page, Thing } from '../model';
import type { Walls } from './around';
import { askingFor, obstaclesOf, type Obstacles } from './obstacles';
import { shiftedBy } from './shifts';

/** How far a piece may go to the side; the nearest first. */
const STEPS = [0, 8, -8, 16, -16, 24, -24, 32, -32] as const;
/** Closer than this, two of them look like one. */
const CLOSE = 7.5;
/** What it costs to lie on another line, or on the edge of a container, for so much of its length and at all; to cross one; and to go to the side. */
const [ON, OVER, ACROSS, ASIDE] = [1, 60, 25, 0.4];
/** With more lines than this it would take too long, and no place is left. */
const MANY = 120;

type Piece = {
  readonly a: Point;
  readonly b: Point;
  readonly box: Box;
  readonly isUpright: boolean;
};
const piecesOf = (points: readonly Point[]): Piece[] =>
  points.slice(1).flatMap((b, i) => {
    const a = points[i];
    if (a === undefined) return [];
    return [{ a, b, box: boxFrom(a, b), isUpright: Math.abs(a.x - b.x) < Math.abs(a.y - b.y) }];
  });
/** The edges of a container: a line along one of them cannot be told from it. */
const edgesOf = ({ x, y, width, height }: Box): Piece[] =>
  piecesOf([
    { x, y },
    { x: x + width, y },
    { x: x + width, y: y + height },
    { x, y: y + height },
    { x, y },
  ]);

/** How much of two ways that go the same way lies on each other. */
function along(one: Piece, other: Piece): number {
  const [a, b] = [one.box, other.box];
  const beside = one.isUpright ? a.x - b.x : a.y - b.y;
  if (Math.abs(beside) >= CLOSE) return 0;
  const [from, long, start, far] = one.isUpright
    ? [a.y, a.height, b.y, b.height]
    : [a.x, a.width, b.x, b.width];
  return Math.max(0, Math.min(from + long, start + far) - Math.max(from, start));
}
const crosses = (one: Piece, other: Piece): boolean => {
  const [upright, level] = one.isUpright ? [one.box, other.box] : [other.box, one.box];
  return (
    upright.x > level.x &&
    upright.x < level.x + level.width &&
    level.y > upright.y &&
    level.y < upright.y + upright.height
  );
};
function costBetween(one: Piece, other: Piece): number {
  if (one.isUpright !== other.isUpright) return crosses(one, other) ? ACROSS : 0;
  const long = along(one, other);
  return long < 1 ? 0 : OVER + long * ON;
}

const isAt = (a: Point | undefined, b: Point | undefined): boolean =>
  a !== undefined && b !== undefined && Math.abs(a.x - b.x) < 1 && Math.abs(a.y - b.y) < 1;
/** Lines from one place, or to one, may well go together: that is how a tree is drawn. */
const isJoined = (a: readonly Point[], b: readonly Point[]): boolean =>
  isAt(a[0], b[0]) || isAt(a.at(-1), b.at(-1));

type One = {
  readonly id: ThingId;
  readonly plain: Point[];
  readonly walls: Walls;
  shifts: readonly number[];
  points: readonly Point[];
};
const isMovable = ({ route, via, leans, ties }: Line): boolean =>
  route === 'around' && via.length === 0 && leans !== 'entity' && ties === undefined;

function chosen(one: One, others: readonly One[], edges: readonly Piece[]): readonly number[] {
  const near = others
    .filter((other) => other !== one && !isJoined(one.points, other.points))
    .flatMap(({ points }) => piecesOf(points));
  const costOf = (shifts: readonly number[]): number => {
    const pieces = piecesOf(shiftedBy(one.plain, shifts, one.walls));
    const lines = pieces.flatMap((piece) => near.map((other) => costBetween(piece, other)));
    const frames = pieces.flatMap((piece) =>
      edges.map((edge) => (piece.isUpright === edge.isUpright ? costBetween(piece, edge) : 0)),
    );
    return (
      [...lines, ...frames].reduce((sum, cost) => sum + cost, 0) +
      shifts.reduce((sum, by) => sum + Math.abs(by) * ASIDE, 0)
    );
  };
  return one.shifts.reduce<{ shifts: readonly number[]; cost: number }>(
    (best, _, at) =>
      STEPS.reduce((now, by) => {
        const shifts = now.shifts.with(at, by);
        const cost = costOf(shifts);
        return cost < now.cost - 0.01 ? { shifts, cost } : now;
      }, best),
    { shifts: one.shifts, cost: costOf(one.shifts) },
  ).shifts;
}

const wallsOf = (obstacles: Obstacles, { line, from, to }: Laid): Walls =>
  askingFor(obstacles, line, [from ?? line.from.point, to ?? line.to.point]).walls;

/** The page with its lines apart, or only these of them. */
export function parted(page: Page, ids?: ReadonlySet<ThingId>): Page {
  const isMine = (line: Line): boolean => isMovable(line) && ids?.has(line.id) !== false;
  const givenAll = (shiftsOf: (line: Line) => readonly number[] | undefined): readonly Thing[] =>
    page.things.map((thing) => {
      if (thing.kind !== 'line' || !isMine(thing)) return thing;
      const { shifts: was, ...rest } = thing;
      const shifts = shiftsOf(thing);
      if (shifts === undefined) return was === undefined ? thing : rest;
      return { ...rest, shifts };
    });
  const things = givenAll(() => undefined);
  const scene = sceneOf({ ...page, things }, { measure: guessed, live: false });
  if (scene.lines.size < 2 || scene.lines.size > MANY) return page;
  const obstacles = obstaclesOf(scene.family, scene.placed.values());
  const all = [...scene.lines.values()].map((laid): One => {
    const plain = [...laid.points];
    const count = isMine(laid.line) ? Math.max(0, plain.length - 3) : 0;
    const shifts = Array.from({ length: count }, () => 0);
    return { id: laid.line.id, plain, walls: wallsOf(obstacles, laid), shifts, points: plain };
  });
  const edges = [...scene.placed.values()].flatMap(({ shape, box }) =>
    shape.container && shape.shape !== 'group' ? edgesOf(box) : [],
  );
  const round = (): void => {
    all.forEach((one) => {
      if (one.shifts.length === 0) return;
      one.shifts = chosen(one, all, edges);
      one.points = shiftedBy(one.plain, one.shifts, one.walls);
    });
  };
  round();
  // The first ones did not know yet where the others would go
  round();
  const found = new Map(all.map(({ id, shifts }) => [id, shifts]));
  return {
    ...page,
    things: givenAll(({ id }) => {
      const shifts = found.get(id);
      return shifts?.some((by) => by !== 0) === true ? shifts : undefined;
    }),
  };
}
