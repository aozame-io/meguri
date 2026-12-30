/** A page with one shape of another page and what is joined with it, laid out anew. */
import { NO_THING, ThingId, sure } from '../brands';
import { boxAround, turnedCorners, type Box } from '../canvas/geometry';
import type { Scene } from '../draw/scene';
import { newLine, newShape } from '../file/fresh';
import { flowRight } from '../layout/layered';
import {
  endAt,
  newLayer,
  NO_ARROW,
  plain,
  richOf,
  type Datum,
  type End,
  type Line,
  type Page,
  type Shape,
  type Thing,
} from '../model';
import { foldedSize } from '../shapes/lanes';
import { around, withInner, type Family } from '../shapes/place';
import type { Join, Joins, Way } from './joins';

/** More shapes than these beside one are left out until they are asked for. */
const MOST = 12;

export type Nearby = {
  readonly start: ThingId;
  /** How many lines away from it a shape may be. */
  readonly levels: number;
  readonly way: Way;
  /** The shapes of which all that is beside them is wanted. */
  readonly opened: ReadonlySet<string>;
};
export type Reached = {
  readonly ids: ReadonlySet<ThingId>;
  /** How many shapes beside this one were left out. */
  readonly left: ReadonlyMap<ThingId, number>;
  /** Whether another level would bring more. */
  readonly goesOn: boolean;
};

/** The shapes that are so many lines away, the nearest first. */
export function reachedFrom(joins: Joins, { start, levels, way, opened }: Nearby): Reached {
  const ids = new Set([start]);
  const cut: [ThingId, readonly ThingId[]][] = [];
  let last = [start];
  // oxlint-disable-next-line no-restricted-syntax -- each level begins at what the one before found
  for (let level = 0; level < levels; level += 1) {
    const next: ThingId[] = [];
    last.forEach((id) => {
      const fresh = joins.beside(id, way).filter((other) => !ids.has(other));
      // One alone is shown itself: the sign for it would take as much room
      const isCut = !opened.has(id) && fresh.length > MOST + 1;
      const shown = isCut ? fresh.slice(0, MOST) : fresh;
      if (isCut) cut.push([id, fresh.slice(MOST)]);
      shown.forEach((other) => {
        ids.add(other);
      });
      next.push(...shown);
    });
    last = next;
  }
  const left = cut.flatMap(([id, others]): [ThingId, number][] => {
    const count = others.filter((other) => !ids.has(other)).length;
    return count === 0 ? [] : [[id, count]];
  });
  const goesOn = last.some((id) => joins.beside(id, way).some((other) => !ids.has(other)));
  return { ids, left: new Map(left), goesOn };
}

const LAYER = sure(ThingId, 'layer');
const MORE = 'more ';
/** The shape whose others the sign asks for. */
export const askedBy = (id: string): string | undefined =>
  id.startsWith(MORE) ? id.slice(MORE.length) : undefined;

/** The data that its text is filled in with, also from what it lay in. */
function dataOf(family: Family, shape: Shape): readonly Datum[] | undefined {
  if (shape.placeholders !== true) return shape.data;
  const all = [shape, ...around(family, shape)].flatMap(({ data = [] }) => data);
  return [...new Map(all.toReversed().map((datum) => [datum.name, datum])).values()];
}

const unlocked = (thing: Thing): Thing => ({ ...thing, locked: false });

const boundsOf = ({ box, rotation }: Shape): Box => boxAround(turnedCorners(box, rotation)) ?? box;
/** Between two columns, with room for what the lines say. */
const between = (joins: readonly Join[]): number =>
  Math.max(
    80,
    ...joins.map(({ line: { text, textLook } }) => {
      const longest = Math.max(
        ...plain(text)
          .split('\n')
          .map((part) => part.length),
      );
      return Math.min(200, longest * textLook.size * 0.6 + 40);
    }),
  );

function laidOut(shapes: readonly Shape[], joins: readonly Join[]): Shape[] {
  const numbers = new Map(shapes.map(({ id }, i) => [id, i]));
  const edges = joins.map(({ from, to }): [number, number] => [
    numbers.get(from) ?? 0,
    numbers.get(to) ?? 0,
  ]);
  const nodes = shapes.map(boundsOf);
  const places = flowRight({ nodes, edges, between: between(joins) });
  return shapes.map((shape, i) => {
    const { x, y } = places[i] ?? { x: 0, y: 0 };
    const { width, height } = shape.box;
    return {
      ...shape,
      box: { width, height, x: Math.round(x - width / 2), y: Math.round(y - height / 2) },
    };
  });
}

/** The page of its own. The shapes keep their ids. `more` is what the sign for those that were left out says. */
export function nearbyPage(
  { page, family, placed }: Scene,
  joins: Joins,
  { ids, left }: Reached,
  more: (count: number) => string,
): Page {
  const nodes = new Set(joins.all.flatMap(({ from, to }) => [from, to]));
  const inner: Thing[] = [];
  const shapes = [...ids].flatMap((id): Shape[] => {
    const at = placed.get(id);
    if (at === undefined) return [];
    const { shape, box, rotation } = at;
    const top = {
      ...shape,
      parent: LAYER,
      box,
      rotation,
      placed: undefined,
      locked: false,
      data: dataOf(family, shape),
    };
    const own = withInner(family, [id]);
    own.delete(id);
    // One that others lie in would bring them all with it
    if ([...own].some((one) => nodes.has(one)))
      return [{ ...top, collapsed: true, box: { ...box, ...foldedSize({ ...shape, box }) } }];
    inner.push(...page.things.filter((thing) => own.has(thing.id)).map(unlocked));
    return [top];
  });
  const known = new Set(inner.map(({ id }) => id));
  const endOf = ({ thing }: End, node: ThingId): End =>
    endAt(thing !== undefined && known.has(thing) ? thing : node);
  const joining = joins.all.filter(({ from, to }) => ids.has(from) && ids.has(to));
  const lines = joining.map(({ line, from, to }): Line => ({
    ...line,
    parent: LAYER,
    locked: false,
    via: [],
    route: 'around',
    from: endOf(line.from, from),
    to: endOf(line.to, to),
  }));
  const own = withInner(
    family,
    joining.map(({ line }) => line.id),
  );
  const labels = page.things.filter((thing) => thing.kind === 'shape' && own.has(thing.id));
  const signs = [...left].map(([id, count]) => {
    const box = { x: 0, y: 0, width: 80, height: 32 };
    const sign: Shape = {
      ...newShape('rectangle', LAYER, box),
      id: sure(ThingId, `${MORE}${id}`),
      text: richOf(more(count)),
      unruled: true,
    };
    const way = newLine(LAYER, endAt(id), endAt(sign.id), 'around');
    const line: Line = { ...way, id: sure(ThingId, `to ${sign.id}`), unruled: true, end: NO_ARROW };
    return { sign, line: { ...line, look: { ...line.look, dash: [3, 3] } } };
  });
  const edges = [
    ...joining,
    ...signs.map(({ sign, line }) => ({ line, from: line.from.thing ?? NO_THING, to: sign.id })),
  ];
  return {
    ...page,
    comments: undefined,
    kept: undefined,
    grid: false,
    things: [
      newLayer(LAYER),
      ...laidOut([...shapes, ...signs.map(({ sign }) => sign)], edges),
      ...inner,
      ...lines,
      ...labels,
      ...signs.map(({ line }) => line),
    ],
  };
}
