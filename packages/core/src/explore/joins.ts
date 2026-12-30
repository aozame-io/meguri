/** Which shapes of a page the lines join, and which way. What is a part of a table or a class counts as that. */
import type { ThingId } from '../brands';
import type { Scene } from '../draw/scene';
import type { Arrow, Line, Shape, Thing } from '../model';
import { isLane } from '../shapes/lanes';
import { around, isShown, seenAs, type Family } from '../shapes/place';
import { spotOf } from '../shapes/tables';

/** `both` is every line, `out` those that lead away from a shape, and `in` those that lead to it. */
export const WAYS = ['both', 'out', 'in'] as const;
export type Way = (typeof WAYS)[number];

export type Join = {
  readonly line: Line;
  /** The shapes at its two ends. */
  readonly from: ThingId;
  readonly to: ThingId;
};
export type Joins = {
  readonly all: readonly Join[];
  /** The shape that this thing is, or is a part of; nothing for what no line can lead to. */
  readonly whole: (id: ThingId | undefined) => ThingId | undefined;
  /** The shapes that one line leads to from there, each once, in the order of the drawing. */
  readonly beside: (id: ThingId, way: Way) => readonly ThingId[];
};

const isGroup = (thing: Thing | undefined): thing is Shape =>
  thing?.kind === 'shape' && thing.shape === 'group';
const hasHead = ({ head }: Arrow): boolean => head !== 'none' && head !== '';

/** The groups with lines inside: they hold a drawing of their own, so what is in them counts by itself. */
function openGroups(family: Family, lines: readonly Line[]): Set<string> {
  const groupsOver = (id: string | undefined): Thing[] => {
    const thing = family.byId.get(id ?? '');
    return thing === undefined ? [] : around(family, thing).filter(isGroup);
  };
  return new Set(
    lines.flatMap(({ from, to }) => {
      if (from.thing === to.thing) return [];
      const others = new Set(groupsOver(to.thing));
      return groupsOver(from.thing).flatMap((group) => (others.has(group) ? [group.id] : []));
    }),
  );
}

export function joinsOf({ family, order }: Scene): Joins {
  const lines = order.filter((thing): thing is Line => thing.kind === 'line');
  const isOpen = openGroups(family, lines);
  const whole = (id: ThingId | undefined): ThingId | undefined => {
    const thing = family.byId.get(id === undefined ? '' : seenAs(family, id));
    if (thing?.kind !== 'shape' || !isShown(family, thing)) return undefined;
    const parent = family.byId.get(thing.parent ?? '');
    // The rows of a class are texts in a lane
    const isRow = thing.shape === 'text' && parent?.kind === 'shape' && isLane(parent);
    let found: Shape = spotOf(family, thing)?.grid.table ?? (isRow ? parent : thing);
    // oxlint-disable-next-line no-restricted-syntax -- stops at the first group that is open
    for (const outer of around(family, found)) {
      if (!isGroup(outer) || isOpen.has(outer.id)) break;
      found = outer;
    }
    return found.id;
  };
  const all = lines.flatMap((line): Join[] => {
    const [from, to] = [whole(line.from.thing), whole(line.to.thing)];
    return from === undefined || to === undefined || from === to ? [] : [{ line, from, to }];
  });
  const found = new Map<ThingId, Record<Way, Set<ThingId>>>();
  const add = (id: ThingId, other: ThingId, way: Way): void => {
    let own = found.get(id);
    if (own === undefined) {
      own = { both: new Set(), out: new Set(), in: new Set() };
      found.set(id, own);
    }
    own[way].add(other);
  };
  all.forEach(({ line, from, to }) => {
    const [isBack, isOn] = [hasHead(line.start), hasHead(line.end)];
    // With heads at both ends or at none, it leads both ways
    const [leadsOn, leadsBack] = [isOn || !isBack, isBack || !isOn];
    (
      [
        [from, to, leadsOn, leadsBack],
        [to, from, leadsBack, leadsOn],
      ] as const
    ).forEach(([id, other, leaves, comes]) => {
      add(id, other, 'both');
      if (leaves) add(id, other, 'out');
      if (comes) add(id, other, 'in');
    });
  });
  return { all, whole, beside: (id, way) => [...(found.get(id)?.[way] ?? [])] };
}

/** The shape with the most others beside it. Of a drawing without lines, nothing. */
export function busiest({ all, beside }: Joins): ThingId | undefined {
  let best: { id: ThingId; count: number } | undefined;
  new Set(all.flatMap(({ from, to }) => [from, to])).forEach((id) => {
    const count = beside(id, 'both').length;
    if (best === undefined || count > best.count) best = { id, count };
  });
  return best?.id;
}
