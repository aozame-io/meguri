/** Lines of a PowerPoint file: they stay tied to their shapes. */
import { distance, middle, turned, type Point } from '../canvas/geometry';
import { newLine } from '../file/fresh';
import type { XmlElement } from '../file/xml';
import { routeOf } from '../lines/route';
import { endAt, endOn, type End, type Line, type Thing } from '../model';
import { familyOf, placeOf, type Placed } from '../shapes/place';
import { strokeOf } from './deckLooks';
import type { DeckWork } from './deckPart';
import { aboutOf, type Placing } from './deckShapes';
import { partIn, type Space } from './deckSpace';
import { allIn, into } from './deckXml';

type Way = {
  readonly points: readonly Point[];
  readonly isBent: boolean;
  readonly curved: boolean;
};
/** The corners of each form in a box of 1 by 1, from where it begins to where it ends. */
function wayIn(form: XmlElement | undefined): Way | undefined {
  const name = form?.attrs['prst'] ?? '';
  if (name === 'line' || name === 'straightConnector1')
    return {
      points: [
        { x: 0, y: 0 },
        { x: 1, y: 1 },
      ],
      isBent: false,
      curved: false,
    };
  const { kind, count } =
    /^(?<kind>bent|curved)Connector(?<count>[2-5])$/u.exec(name)?.groups ?? {};
  if (kind === undefined) return undefined;
  const bends = allIn(into(form, 'avLst'), 'gd').map(({ attrs }) =>
    Number((attrs['fmla'] ?? '').replace(/^val\s+/u, '')),
  );
  const at = (i: number): number => {
    const bend = bends[i] ?? Number.NaN;
    return Number.isFinite(bend) ? bend / 100_000 : 0.5;
  };
  const corners: Readonly<Record<string, readonly (readonly [number, number])[]>> = {
    2: [[1, 0]],
    3: [
      [at(0), 0],
      [at(0), 1],
    ],
    4: [
      [at(0), 0],
      [at(0), at(1)],
      [1, at(1)],
    ],
    5: [
      [at(0), 0],
      [at(0), at(1)],
      [at(2), at(1)],
      [at(2), 1],
    ],
  };
  const inner = (corners[count ?? ''] ?? []).map(([x, y]) => ({ x, y }));
  return {
    points: [{ x: 0, y: 0 }, ...inner, { x: 1, y: 1 }],
    isBent: true,
    curved: kind === 'curved',
  };
}
export const isLineLike = (element: XmlElement): boolean =>
  wayIn(into(element, 'spPr', 'prstGeom')) !== undefined;

/** An end that is still to be tied: to the thing with that number, if that is where the line ends. */
type Loose = { readonly number: string | undefined; readonly at: Point };
export type LooseLine = { readonly line: Line; readonly from: Loose; readonly to: Loose };

export function lineFrom(
  element: XmlElement,
  { id, parent, stand }: Placing,
  space: Space,
  work: DeckWork,
): LooseLine {
  const own = into(element, 'spPr');
  const style = into(element, 'style');
  const way = wayIn(into(own, 'prstGeom')) ?? wayIn(undefined);
  const { box, rotation, flipX, flipY } = stand;
  const put = ({ x, y }: Point): Point =>
    turned(
      {
        x: box.x + (flipX ? 1 - x : x) * box.width,
        y: box.y + (flipY ? 1 - y : y) * box.height,
      },
      middle(box),
      rotation,
    );
  const points = (
    way?.points ?? [
      { x: 0, y: 0 },
      { x: 1, y: 1 },
    ]
  ).map(put);
  const [first = put({ x: 0, y: 0 }), second = first] = points;
  const last = points.at(-1) ?? first;
  const isRight = way?.isBent === true && !way.curved;
  const inner = points.slice(1, -1);
  // With its bend in the middle it finds its way by itself, and goes on doing so when a shape is moved
  const isUsual =
    isRight &&
    points.length === 4 &&
    Math.abs((inner[0]?.x ?? 0) + (inner[1]?.x ?? 0) - first.x - last.x) < 1 &&
    Math.abs((inner[0]?.y ?? 0) + (inner[1]?.y ?? 0) - first.y - last.y) < 1;
  const isAcross = Math.abs(second.x - first.x) >= Math.abs(second.y - first.y);
  const {
    look,
    alpha,
    style: named,
    start,
    end,
  } = strokeOf([into(own, 'ln')], into(style, 'lnRef'), work.painter);
  const line = newLine(parent, endOn(first), endOn(last), isRight ? 'orthogonal' : 'straight');
  const ties = into(element, 'nvCxnSpPr', 'cNvCxnSpPr');
  const loose = (name: string, at: Point): Loose => ({
    number: into(ties, name)?.attrs['id'],
    at: space.onSlide(at),
  });
  return {
    line: {
      ...line,
      ...aboutOf(element, work),
      id,
      via: isUsual ? [] : inner,
      ...(isUsual ? { leans: isAcross ? 'across' : 'down' } : {}),
      curved: way?.curved === true,
      start,
      end,
      ...(named === undefined ? {} : { styled: { stroke: named } }),
      look: {
        ...line.look,
        ...look,
        rounded: false,
        ...(alpha < 1 ? { fade: { stroke: alpha } } : {}),
      },
    },
    from: loose('stCxn', first),
    to: loose('endCxn', last),
  };
}

/** How far a line may end from the edge of the shape that it is tied to. */
const NEAR = 3;
const inside = (value: number): number => Math.min(1, Math.max(0, value));
const round = (value: number): number => Math.round(value * 10_000) / 10_000;

/**
 * The things with their lines tied. A line whose end is not at its shape stays where it is: that is what the file shows, as
 * when a program moved the shape and not the line.
 */
export function tied(
  things: readonly Thing[],
  loose: ReadonlyMap<string, LooseLine>,
  ids: ReadonlyMap<string, string>,
): Thing[] {
  if (loose.size === 0) return [...things];
  const family = familyOf(things);
  const endFor = ({ number, at }: Loose, apart: End): End => {
    const id = ids.get(number ?? '');
    const shape = id === undefined ? undefined : family.byId.get(id);
    if (shape?.kind !== 'shape') return apart;
    const placed = placeOf(family, shape);
    const part = partIn(placed, at);
    const near = { x: inside(part.x), y: inside(part.y) };
    const { width, height } = placed.box;
    const far = Math.hypot((part.x - near.x) * width, (part.y - near.y) * height);
    return far > NEAR ? apart : endAt(shape.id, { x: round(near.x), y: round(near.y) });
  };
  const find = (id: string): Placed | undefined => {
    const shape = family.byId.get(id);
    return shape?.kind === 'shape' ? placeOf(family, shape) : undefined;
  };
  /** One that goes the same way without its corners does not need them, and follows its shapes better so. */
  const free = (line: Line): Line => {
    if (line.route !== 'orthogonal' || line.via.length === 0) return line;
    const alone = { ...line, via: [] };
    const [as, by] = [routeOf(line, find), routeOf(alone, find)];
    const isSame =
      as.length === by.length &&
      as.every((point, i) => distance(point, by[i] ?? { x: Number.NaN, y: 0 }) < 1);
    return isSame ? alone : line;
  };
  return things.map((thing): Thing => {
    const own = loose.get(thing.id);
    if (own === undefined || thing.kind !== 'line') return thing;
    return free({ ...thing, from: endFor(own.from, thing.from), to: endFor(own.to, thing.to) });
  });
}
