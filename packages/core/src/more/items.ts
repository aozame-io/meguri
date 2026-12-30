/** What the text is to say after an edit: each thing on the page that has a statement, or gets one. */
import type { ThingId } from '../brands';
import type { Line, Shape, Thing } from '../model';
import { around, familyOf } from '../shapes/place';
import { freeName } from '../written/saying';
import type { Scope } from '../written/scribe';
import type { Kind, Statement, Values } from './kind';
import { homeOf, labelIn, sideOf, type Side } from './side';

export type Told = {
  readonly things: readonly Thing[];
  readonly says: readonly Statement[];
  readonly names: ReadonlyMap<string, string>;
};

/** One that the text is to say. */
export type Item = {
  readonly id: string;
  /** Its statement, by the place among them. Nothing for a new one. */
  readonly like: number | undefined;
  readonly was: Values;
  readonly values: Values;
  readonly raw?: string | undefined;
  /** What stands behind all that is in a new one. */
  readonly closing?: string | undefined;
  readonly isNode: boolean;
  readonly parent?: string | undefined;
  readonly order?: number | undefined;
};

/** Behind all others. */
const LAST = 1e6;

/** The things of the page that the text knows, by the ids that they have in what it tells. */
function knownOn(things: readonly Thing[], told: readonly Thing[]): Map<string, Thing> {
  const byKey = new Map(told.map((thing) => [thing.told?.key, thing]));
  return new Map(
    things.flatMap(({ id, told: own }) => {
      const found = own?.key === undefined ? undefined : byKey.get(own.key);
      // A second one with the same key is a copy
      byKey.delete(own?.key);
      return found === undefined ? [] : [[id, found] as const];
    }),
  );
}

/** What things are called in the text, for the lines between them. */
type Names = ReadonlyMap<string, string>;
function nameAt({ family }: Side, names: Names, id: ThingId | undefined): string | undefined {
  const thing = id === undefined ? undefined : family.byId.get(id);
  if (thing === undefined) return undefined;
  const found = [thing, ...around(family, thing)].find((one) => names.has(one.id));
  return names.get(found?.id ?? '');
}
const valuesIn = (kind: Kind, side: Side, names: Names, thing: Thing): Values => {
  if (kind.valuesOf !== undefined && thing.kind === 'shape') return kind.valuesOf(thing, side);
  const label = { label: labelIn(thing) };
  if (thing.kind !== 'line') return label;
  const [from, to] = [thing.from.thing, thing.to.thing].map((id) => nameAt(side, names, id));
  return {
    ...label,
    ...(from === undefined ? {} : { from }),
    ...(to === undefined ? {} : { to }),
    ...kind.valuesOf?.(thing, side),
  };
};

const isShape = (thing: Thing | undefined): thing is Shape => thing?.kind === 'shape';

export type Items = {
  readonly items: readonly Item[];
  /** What each thing on the page is called now. */
  readonly names: ReadonlyMap<string, string>;
  /** What one of the text is called now, and nothing when it is gone. */
  readonly nameNow: (name: string) => string | undefined;
};
export function itemsOn(
  kind: Kind,
  text: string,
  { things: told, says, names: extra }: Told,
  { family, things }: Scope,
): Items {
  const [was, now] = [sideOf(familyOf(told), told), sideOf(family, things)];
  const places = new Map(says.flatMap(({ id }, i) => (id === undefined ? [] : [[id, i] as const])));
  const known = knownOn(things, told);
  const placeOf = ({ id }: Thing): number | undefined => places.get(known.get(id)?.id ?? '');
  const isNode = (thing: Thing): boolean => says[placeOf(thing) ?? -1]?.isNode === true;
  const oldKeys = new Map(told.map((thing) => [thing.told?.key, thing]));
  /** Whether it is on the page only: also a copy, but not one of what is drawn beside the statements. */
  const isNew = (thing: Thing): boolean => {
    if (thing.kind === 'layer' || known.has(thing.id) || thing.told?.text !== undefined)
      return false;
    const twin = oldKeys.get(thing.told?.key);
    return (
      twin === undefined ||
      (thing.told?.key !== undefined && (places.has(twin.id) || extra.has(twin.id)))
    );
  };
  const shapes = things.filter(isShape);
  const fresh = shapes.filter(
    (shape) => isNew(shape) && shape.placed === undefined && shape.shape !== 'group',
  );
  const homes = shapes.filter((one) => one.container && (isNode(one) || fresh.includes(one)));
  const homesFor = (one: Shape): Shape[] =>
    kind.fits === undefined ? homes : homes.filter((home) => kind.fits?.(one, home) === true);
  const parents = new Map<string, Shape | undefined>(
    shapes
      .filter((one) => isNode(one) || fresh.includes(one))
      .map((one) => {
        if (kind.parentOf !== undefined) return [one.id, kind.parentOf(one, now)] as const;
        const outer = around(family, one).map(({ id }) => id);
        return [one.id, homeOf(now, one, homesFor(one), outer)] as const;
      }),
  );
  const depthOf = (id: string): number => {
    const parent = parents.get(id);
    return parent === undefined ? 0 : depthOf(parent.id) + 1;
  };

  const oldNames: Names = new Map([
    ...extra,
    ...says.flatMap(({ id, name }): [string, string][] =>
      id === undefined || name === undefined ? [] : [[id, name]],
    ),
  ]);
  const taken = new Set(oldNames.values());
  const names = new Map<string, string>(
    [...known].flatMap(([id, { id: old }]): [string, string][] => {
      const name = oldNames.get(old);
      const thing = family.byId.get(id);
      if (name === undefined || thing === undefined) return [];
      const own = isShape(thing) ? kind.nameIn?.(thing) : undefined;
      // Two cannot have one name
      if (own === undefined || taken.has(own)) return [[id, name]];
      taken.add(own);
      return [[id, own]];
    }),
  );
  const newNames = new Map(
    [...known].flatMap(([id, { id: old }]) => {
      const [before, name] = [oldNames.get(old), names.get(id)];
      return before === undefined || name === undefined ? [] : [[before, name] as const];
    }),
  );
  const olds = new Set(oldNames.values());
  const nameNow = (name = ''): string | undefined =>
    newNames.get(name) ?? (olds.has(name) ? undefined : name);
  const raws = new Map<string, string>();
  // The outer ones first, as those in them can only be told when they are
  fresh
    .toSorted((a, b) => depthOf(a.id) - depthOf(b.id))
    .forEach((thing) => {
      const parent = parents.get(thing.id);
      if (parent !== undefined && !known.has(parent.id) && !raws.has(parent.id)) return;
      const [label, depth] = [labelIn(thing), depthOf(thing.id)];
      const own = kind.nameIn?.(thing);
      if (own !== undefined && taken.has(own)) return;
      const name = own ?? freeName(label, taken, kind.isName);
      const home = names.get(parent?.id ?? '') ?? '';
      const raw = kind.anew?.({ thing, label, name, depth, parent, home, side: now });
      if (raw !== undefined) raws.set(thing.id, raw);
      else if (kind.isNamed?.(thing) !== true) return;
      names.set(thing.id, name);
      taken.add(name);
    });

  /** One that the text does not tell is no home there: what lies in it belongs to the next one. */
  const homeIn = (id: string): string | undefined => {
    const parent = parents.get(id);
    return parent === undefined || isNode(parent) || raws.has(parent.id)
      ? parent?.id
      : homeIn(parent.id);
  };
  const flatOrder = (thing: Thing): number => {
    // One that was told in it before it stays there
    const { id: name } = says[placeOf(thing) ?? -1] ?? {};
    const wasIn = (one: Thing): boolean =>
      name !== undefined && says[placeOf(one) ?? -1]?.parent === name;
    const inner = shapes.filter((one) => homeIn(one.id) === thing.id && !wasIn(one));
    const first = Math.min(...inner.map((one) => flatOrder(one) - 5));
    return Math.min((placeOf(thing) ?? LAST) * 10, first);
  };
  const lineRaw = (thing: Line): string | undefined => {
    const [from, to] = [thing.from.thing, thing.to.thing].map((id) => nameAt(now, names, id));
    if (from === undefined || to === undefined) return undefined;
    return kind.edge?.(from, to, labelIn(thing), thing, now);
  };
  const lineOf = (thing: Line): Item | undefined => {
    const raw = lineRaw(thing);
    return raw === undefined
      ? undefined
      : { id: thing.id, like: undefined, was: {}, values: {}, raw, isNode: false };
  };
  const own = things.flatMap((thing): Item[] => {
    const like = placeOf(thing);
    const old = known.get(thing.id);
    const raw = raws.get(thing.id);
    if (like === undefined && raw === undefined) return [];
    const values = valuesIn(kind, now, names, thing);
    const words = says[like ?? -1]?.words ?? {};
    // A line that lost what it went to is none any more
    if (thing.kind === 'line' && ['from', 'to'].some((end) => end in words && !(end in values)))
      return [];
    const before = old === undefined ? {} : valuesIn(kind, was, oldNames, old);
    // Where the statement has no words for its ends, another one takes its place
    if (
      thing.kind === 'line' &&
      kind.edge !== undefined &&
      !('from' in words) &&
      ['from', 'to'].some((end) => values[end] !== nameNow(before[end]))
    )
      return [lineOf(thing) ?? []].flat();
    const home = homeIn(thing.id);
    const called = names.get(thing.id);
    return [
      {
        id: thing.id,
        like,
        was: {
          ...before,
          ...(called === undefined ? {} : { name: oldNames.get(old?.id ?? '') ?? '' }),
          home: oldNames.get(says[like ?? -1]?.parent ?? '') ?? '',
        },
        values: {
          ...values,
          ...(called === undefined ? {} : { name: called }),
          home: names.get(home ?? '') ?? '',
        },
        raw,
        closing:
          raw !== undefined && thing.kind === 'shape' && thing.container ? kind.closing : undefined,
        isNode: raw !== undefined || isNode(thing),
        parent: kind.isFlat === true ? undefined : home,
        order:
          thing.kind === 'shape'
            ? kind.isFlat === true
              ? flatOrder(thing)
              : kind.order?.(thing, now, text)
            : undefined,
      },
    ];
  });
  const lines = things.flatMap((thing): Item[] => {
    if (thing.kind !== 'line' || !isNew(thing)) return [];
    return [lineOf(thing) ?? []].flat();
  });
  const rows = (kind.rows?.(was, now) ?? []).flatMap((row): Item[] => {
    const like = row.like === undefined ? undefined : places.get(row.like);
    if (like === undefined && row.raw === undefined) return [];
    const isNodeRow = like === undefined || says[like]?.isNode === true;
    const { id, was: old = {}, values, raw } = row;
    return [{ id, like, was: old, values, raw, isNode: isNodeRow }];
  });
  return { items: [...own, ...rows, ...lines], names, nameNow };
}
