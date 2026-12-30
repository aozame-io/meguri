/** The way of a line on the sheet: from what it begins at to what it ends at, through the points in between. */
import { between, distance, holds, middle, minus, type Box, type Point } from '../canvas/geometry';
import type { End, Line } from '../model';
import { isSlanted, type Leaning } from '../routing';
import type { Placed } from '../shapes/place';
import { around, type Walls } from './around';
import { fixedOn, leaves, meets, sideOf, wayOf, type Way } from './edge';
import { besides, isLevel, isSquare, levelWay, meetsSquarely, sideTo, type Reach } from './levels';
import { JETTY, withoutStraight, type Port } from './orthogonal';
import { besideRows, type Find } from './rows';
import { shiftedBy } from './shifts';
import { entityWay, isometricCorner, keptApart, uprightAims } from './slants';

export type { Find } from './rows';

const SIDES: readonly Way[] = ['n', 'e', 's', 'w'];
const NO_WALLS: Walls = () => [];
const HERE: Point = { x: 0, y: 0 };

type Known = { placed: Placed | undefined; end: End };

const looseAt = ({ end, placed }: Known): Point =>
  placed === undefined ? (end.point ?? HERE) : middle(placed.box);

function straight(
  from: Known,
  to: Known,
  { via, upright }: Pick<Line, 'via' | 'upright'>,
): Point[] {
  const isLoose = via.length === 0 && from.end.at === undefined && to.end.at === undefined;
  const isUpright = upright === true || isSquare(from.placed) || isSquare(to.placed);
  if (isUpright && isLoose && from.placed !== undefined && to.placed !== undefined) {
    const aims = uprightAims(from.placed.box, to.placed.box);
    if (aims !== undefined)
      return [meets(from.placed, aims[1], aims[0]), meets(to.placed, aims[0], aims[1])];
  }
  const next = via[0] ?? aim(to);
  const last = via.at(-1) ?? aim(from);
  return [tip(from, next), ...via, tip(to, last)];
}
const aim = (one: Known): Point =>
  one.placed !== undefined && one.end.at !== undefined
    ? fixedOn(one.placed, one.end.at)
    : looseAt(one);
const tip = (one: Known, towards: Point): Point =>
  one.placed === undefined || one.end.at !== undefined
    ? aim(one)
    : isSquare(one.placed)
      ? meetsSquarely(one.placed, towards)
      : meets(one.placed, towards, middle(one.placed.box));

/**
 * The side where the text of a shape stands beside it, as below an icon: a line that leaves there runs over the text. To
 * something straight that way there is no better one.
 */
function saidAt({ placed }: Known, other: Known): Way | undefined {
  if (placed?.rotation !== 0 || placed.shape.text.length === 0) return undefined;
  const { box, shape } = placed;
  const { beside } = shape.textLook;
  const to = other.placed === undefined ? aim(other) : middle(other.placed.box);
  if (beside.y !== 0 && beside.x === 0)
    return to.x > box.x && to.x < box.x + box.width ? undefined : beside.y > 0 ? 's' : 'n';
  if (beside.x !== 0 && beside.y === 0)
    return to.y > box.y && to.y < box.y + box.height ? undefined : beside.x > 0 ? 'e' : 'w';
  return undefined;
}

type Told = {
  readonly leans?: Leaning | undefined;
  readonly shut?: Way | undefined;
  /** The bend that the line goes to first. */
  readonly towards?: Point | undefined;
};
/** The box around the shape as it stands, for ways that go around it. It is not left on the side that is `shut`. */
function portOf(one: Known, { leans, shut, towards }: Told = {}): Port {
  if (one.placed === undefined)
    return { exits: [{ point: aim(one), way: undefined }], box: undefined };
  const { placed, end } = one;
  const [north, east, south, west] = SIDES.map((way) => ({
    point: leaves(placed, middle(placed.box), way),
    way,
  }));
  const box: Box = {
    x: west?.point.x ?? 0,
    y: north?.point.y ?? 0,
    width: (east?.point.x ?? 0) - (west?.point.x ?? 0),
    height: (south?.point.y ?? 0) - (north?.point.y ?? 0),
  };
  // A message leaves a lifeline to either side, from any height
  if (
    placed.shape.shape === 'umlLifeline' &&
    end.at !== undefined &&
    end.at.y > 0 &&
    end.at.y < 1
  ) {
    const point = fixedOn(placed, end.at);
    return {
      exits: [
        { point, way: 'e' },
        { point, way: 'w' },
      ],
      box,
    };
  }
  // To a bend at its own height it goes straight
  const level = end.at === undefined && towards !== undefined && besides(placed.box, towards);
  if (level) {
    const point = meetsSquarely(placed, towards);
    return { exits: [{ point, way: sideTo(placed.box, towards) }], box };
  }
  return end.at === undefined
    ? {
        exits: { across: [east, west], down: [north, south], any: [north, east, south, west] }[
          leans === 'across' || leans === 'down' ? leans : 'any'
        ].flatMap((exit) => (exit === undefined || exit.way === shut ? [] : exit)),
        box,
      }
    : { exits: [{ point: fixedOn(placed, end.at), way: sideOf(placed, end.at) }], box };
}

/**
 * A fixed place far inside the box, such as on the slope of a wide diamond. A first corner as near as usual would lie in
 * the shape, so the way begins where it comes out of the box.
 */
function broughtOut(port: Port): Port {
  const { box, exits } = port;
  const [exit] = exits;
  if (box === undefined || exit?.way === undefined || exits.length > 1) return port;
  const { point, way } = exit;
  const to = wayOf(way);
  const edge = {
    x: to.x === 0 ? point.x : box.x + (to.x > 0 ? box.width : 0),
    y: to.y === 0 ? point.y : box.y + (to.y > 0 ? box.height : 0),
  };
  const isFar = (edge.x - point.x) * to.x + (edge.y - point.y) * to.y >= JETTY;
  return isFar ? { exits: [{ point: edge, way }], box } : port;
}

const free = (point: Point): Port => ({ exits: [{ point, way: undefined }], box: undefined });

/** Which way a line goes on after a point, so that the next piece does not turn back over it. */
function onwards(points: readonly Point[]): Way | undefined {
  const [a, b] = [points.at(-2), points.at(-1)];
  if (a === undefined || b === undefined) return undefined;
  const by = minus(b, a);
  if (Math.abs(by.x) > Math.abs(by.y)) return by.x > 0 ? 'e' : 'w';
  return by.y > 0 ? 's' : 'n';
}

/** The place itself, where the way began outside of it. */
const tipOf = (own: Port, out: Port): Point[] =>
  own === out ? [] : own.exits.map(({ point }) => point);

/** A fixed place is an end of its own, however large its shape. */
function reachOf(one: Known): Reach {
  if (one.placed !== undefined && one.end.at === undefined)
    return { placed: one.placed, box: one.placed.box };
  return { placed: undefined, box: { ...aim(one), width: 0, height: 0 } };
}

function squared(
  [from, to]: readonly [Known, Known],
  { via, leans, route }: Line,
  walls: Walls,
): Point[] {
  if (isLevel(leans) && (from.placed === undefined || from.placed !== to.placed)) {
    const way = levelWay([reachOf(from), reachOf(to)], leans === 'down' ? 'y' : 'x', via[0]);
    if (way !== undefined) return withoutStraight(way);
  }
  const keepsOff = route === 'around' && leans === undefined && via.length === 0;
  const [first, end] = [
    portOf(from, { leans, shut: keepsOff ? saidAt(from, to) : undefined, towards: via[0] }),
    portOf(to, { leans, shut: keepsOff ? saidAt(to, from) : undefined, towards: via.at(-1) }),
  ];
  const [start, goal] = [broughtOut(first), broughtOut(end)];
  const stops = [...via.map(free), goal];
  const points: Point[] = [];
  let port = start;
  // oxlint-disable-next-line no-restricted-syntax -- each piece begins where the one before ended
  for (const stop of stops) {
    const piece = around(port, stop, walls);
    points.push(...piece.slice(points.length === 0 ? 0 : 1));
    const [last] = stop.exits;
    if (last !== undefined) {
      const way = onwards(piece);
      port = { exits: [{ point: last.point, way }], box: undefined };
    }
  }
  return withoutStraight([...tipOf(first, start), ...points, ...tipOf(end, goal)]);
}

/** The sides that a line between tables can leave by: that of its fixed place, or either. */
function sidesOf({ exits }: Port): Parameters<typeof entityWay>[0] {
  const all = exits.flatMap(({ point, way }) => {
    if (way === 'n' || way === 's') return [];
    return way === undefined
      ? [
          { point, to: 1 as const },
          { point, to: -1 as const },
        ]
      : [{ point, to: way === 'e' ? (1 as const) : (-1 as const) }];
  });
  // One at the top or below goes out to whatever side is nearer
  const ways = exits.flatMap(({ point }) => [
    { point, to: 1 as const },
    { point, to: -1 as const },
  ]);
  return all.length === 0 ? ways : all;
}
function slanted(from: Known, to: Known, leans: Leaning): Point[] {
  if (leans === 'entity') return entityWay(sidesOf(portOf(from)), sidesOf(portOf(to)));
  const corner = isometricCorner(aim(from), aim(to), leans === 'isometricDown');
  // So near to one of them that there is no room for a corner, or that the way has this slope anyway
  const isWithin = [from, to].some(
    ({ placed }) => placed !== undefined && holds(placed.box, corner),
  );
  return straight(from, to, { via: isWithin ? [] : [corner] });
}

/** A loop beside a shape, for a line that comes back to where it began. */
function looped(placed: Placed): Point[] {
  const { box } = placed;
  const right = box.x + box.width;
  const [high, low] = [box.y + box.height * 0.25, box.y + box.height * 0.75];
  const out = right + Math.max(20, Math.min(40, box.width / 2));
  const center = middle(box);
  return [
    meets(placed, { x: out, y: high }, { x: center.x, y: high }),
    { x: out, y: high },
    { x: out, y: low },
    meets(placed, { x: out, y: low }, { x: center.x, y: low }),
  ];
}

function wayBetween(line: Line, find: Find, walls: Walls): Point[] {
  const known = (end: End): Known => ({
    end,
    placed: end.thing === undefined ? undefined : find(end.thing),
  });
  const [from, to] = [known(line.from), known(line.to)];
  const isLoose = line.via.length === 0 && line.from.at === undefined && line.to.at === undefined;
  if (from.placed !== undefined && from.placed === to.placed && isLoose) return looped(from.placed);
  const { route, leans, via } = line;
  if (leans === 'across' && isLoose) {
    const beside = besideRows([from.placed, to.placed], find);
    if (beside !== undefined) return beside;
  }
  if (leans !== undefined && isSlanted(leans))
    return via.length === 0 ? slanted(from, to, leans) : straight(from, to, line);
  if (route === 'straight') return straight(from, to, line);
  const points = squared([from, to], line, walls);
  return via.length > 0 ? points : shiftedBy(points, line.shifts, walls);
}

/** The room that a shape keeps free around itself. */
const roomAt = ({ thing }: End, find: Find): number =>
  (thing === undefined ? undefined : find(thing))?.shape.params['perimeterSpacing'] ?? 0;
/** `walls` is what the line goes around; left out, it goes across what is in between. */
export function routeOf(line: Line, find: Find, walls: Walls = NO_WALLS): Point[] {
  const { apart } = line;
  const points = wayBetween(line, find, walls);
  const [from, to] = [
    (apart?.from ?? 0) + roomAt(line.from, find),
    (apart?.to ?? 0) + roomAt(line.to, find),
  ];
  return from === 0 && to === 0 ? points : keptApart(points, { from, to });
}

const lengthOf = (points: readonly Point[]): number =>
  points.reduce(
    (sum, point, i) => sum + (i === 0 ? 0 : distance(point, points[i - 1] ?? point)),
    0,
  );

/** The point at a part of the way, from 0 to 1, and the way it goes there. */
export function pointAlong(points: readonly Point[], part: number): { point: Point; to: Point } {
  let left = lengthOf(points) * Math.min(1, Math.max(0, part));
  // oxlint-disable-next-line no-restricted-syntax -- stops at the piece that holds the place
  for (let i = 1; i < points.length; i += 1) {
    const [a, b] = [points[i - 1] ?? HERE, points[i] ?? HERE];
    const long = distance(a, b);
    if (long > 0 && (left <= long || i === points.length - 1))
      return {
        point: between(a, b, Math.min(1, left / long)),
        to: { x: (b.x - a.x) / long, y: (b.y - a.y) / long },
      };
    left -= long;
  }
  return { point: points[0] ?? HERE, to: { x: 1, y: 0 } };
}

/** Where a text of the line stands: along it from -1 to 1, and `y` beside it. */
export function besideLine(points: readonly Point[], { x, y }: Point): Point {
  const { point, to } = pointAlong(points, (x + 1) / 2);
  return { x: point.x + to.y * y, y: point.y - to.x * y };
}
