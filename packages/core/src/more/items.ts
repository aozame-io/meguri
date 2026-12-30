/** What the text is to say after an edit: each thing on the page that has a statement, or gets one. */
import type { ThingId } from '../brands';
import type { Shape, Thing } from '../model';
import { around, familyOf } from '../shapes/place';
import { freeName } from '../written/saying';
import type { Scope } from '../written/scribe';
import type { Kind, Statement, Values } from './kind';
import { homeOf, labelIn, sideOf, type Side } from './side';

export type Told = { readonly things: readonly Thing[]; readonly says: readonly Statement[] };

/** One that the text is to say. */
export type Item = {
  readonly id: string;
  /** Its statement, by the place among them. Nothing for a new one. */
  readonly like: number | undefined;
  readonly was: Values;
  readonly values: Values;
  readonly raw?: string | undefined;
  readonly isNode: boolean;
  readonly parent?: string | undefined;
  readonly order?: number | undefined;
};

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

export function itemsOn(
  kind: Kind,
  text: string,
  { things: told, says }: Told,
  { family, things }: Scope,
): Item[] {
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
    return twin === undefined || (thing.told?.key !== undefined && places.has(twin.id));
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
        const outer = around(family, one).map(({ id }) => id);
        return [one.id, homeOf(now, one, homesFor(one), outer)] as const;
      }),
  );
  const depthOf = (id: string): number => {
    const parent = parents.get(id);
    return parent === undefined ? 0 : depthOf(parent.id) + 1;
  };

  const oldNames: Names = new Map(
    says.flatMap(({ id, name }) => (id === undefined || name === undefined ? [] : [[id, name]])),
  );
  const taken = new Set(says.flatMap(({ name }) => name ?? []));
  const names = new Map<string, string>(
    [...known].flatMap(([id, { id: old }]) => {
      const name = oldNames.get(old);
      return name === undefined ? [] : [[id, name] as const];
    }),
  );
  const raws = new Map<string, string>();
  // The outer ones first, as those in them can only be told when they are
  fresh
    .toSorted((a, b) => depthOf(a.id) - depthOf(b.id))
    .forEach((thing) => {
      const parent = parents.get(thing.id);
      if (parent !== undefined && !known.has(parent.id) && !raws.has(parent.id)) return;
      const [label, depth] = [labelIn(thing), depthOf(thing.id)];
      const name = freeName(label, taken, kind.isName);
      const raw = kind.anew?.({ thing, label, name, depth, parent, side: now });
      if (raw === undefined) return;
      raws.set(thing.id, raw);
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
  const own = things.flatMap((thing): Item[] => {
    const like = placeOf(thing);
    const old = known.get(thing.id);
    const raw = raws.get(thing.id);
    if (like === undefined && raw === undefined) return [];
    return [
      {
        id: thing.id,
        like,
        was: old === undefined ? {} : valuesIn(kind, was, oldNames, old),
        values: valuesIn(kind, now, names, thing),
        raw,
        isNode: raw !== undefined || isNode(thing),
        parent: homeIn(thing.id),
        order: thing.kind === 'shape' ? kind.order?.(thing, now, text) : undefined,
      },
    ];
  });
  const lines = things.flatMap((thing): Item[] => {
    if (thing.kind !== 'line' || !isNew(thing) || kind.edge === undefined) return [];
    const [from, to] = [thing.from.thing, thing.to.thing].map((id) => nameAt(now, names, id));
    if (from === undefined || to === undefined) return [];
    const raw = kind.edge(from, to, labelIn(thing), thing);
    return [{ id: thing.id, like: undefined, was: {}, values: {}, raw, isNode: false }];
  });
  const rows = (kind.rows?.(was, now) ?? []).flatMap((row): Item[] => {
    const like = row.like === undefined ? undefined : places.get(row.like);
    if (like === undefined && row.raw === undefined) return [];
    const isNodeRow = like === undefined || says[like]?.isNode === true;
    const { id, was: old = {}, values, raw } = row;
    return [{ id, like, was: old, values, raw, isNode: isNodeRow }];
  });
  return [...own, ...rows, ...lines];
}
