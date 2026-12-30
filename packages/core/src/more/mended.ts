/** What the things on the page are called in a text, before and after it was mended. */
import type { Thing } from '../model';
import { familyOf } from '../shapes/place';
import type { Scope } from '../written/scribe';
import type { Told } from './items';
import { labelIn } from './side';

export type Mended = {
  readonly text: string;
  /** Which one each statement of it is about. */
  readonly ids: readonly (string | undefined)[];
  readonly names: ReadonlyMap<string, string>;
};
/** The names of those that say something else now, or are gone, and have no statement for it. */
export function unsaidIn({ things, says, names }: Told, { things: now }: Scope): Set<string> {
  const said = new Set(says.map(({ id }) => id));
  // The first one, as a copy has the same key
  const labels = new Map(now.toReversed().map((thing) => [thing.told?.key, labelIn(thing)]));
  return new Set(
    things.flatMap((thing) => {
      const name = names.get(thing.id);
      const isSame = labels.get(thing.told?.key) === labelIn(thing);
      return name === undefined || said.has(thing.id) || isSame ? [] : [name];
    }),
  );
}

/** The keys that the things on the page have in another text. All else that is drawn there keeps its own. */
export function keysIn(told: Told, { ids, names }: Mended, { things }: Scope): Map<string, string> {
  const keys = new Map(told.things.map(({ id, told: own }) => [id as string, own?.key ?? '']));
  const known = new Set<string>();
  const found = new Map(
    ids.flatMap((id, i) => {
      const key = keys.get(told.says[i]?.id ?? '');
      if (id === undefined || key === undefined) return [];
      known.add(key);
      return [[id, key] as const];
    }),
  );
  const ofName = new Map([...told.names].map(([id, name]) => [name, keys.get(id)]));
  things.forEach(({ id }) => {
    const key = ofName.get(names.get(id) ?? '');
    if (key === undefined || found.has(id) || known.has(key)) return;
    known.add(key);
    found.set(id, key);
  });
  // The first one, as a copy has the same key
  const renamed = new Map(
    things.toReversed().flatMap(({ id, told: own }) => {
      const now = found.get(id);
      return own?.key === undefined || now === undefined ? [] : [[own.key, now] as const];
    }),
  );
  things.forEach(({ id, told: own }) => {
    if (own?.key === undefined || found.has(id)) return;
    // What is drawn beside a statement is called after it: `score task Make tea`
    const { key: old } = own;
    const end = [...old.matchAll(/ /gu)]
      .map(({ index }) => index + 1)
      .find((from) => renamed.has(old.slice(from)));
    const key =
      end === undefined ? old : `${old.slice(0, end)}${renamed.get(old.slice(end)) ?? ''}`;
    // A copy of it keeps the same one
    known.add(key);
    found.set(id, key);
  });
  return found;
}
export const rekeyed = ({ family, things }: Scope, keys: ReadonlyMap<string, string>): Scope => {
  const inside = new Set(things.map(({ id }) => id));
  const known = (thing: Thing): Thing => {
    const key = keys.get(thing.id);
    return { ...thing, told: key === undefined ? undefined : { ...thing.told, key } };
  };
  const all = [...family.byId.values()].map((thing) =>
    inside.has(thing.id) ? known(thing) : thing,
  );
  return { family: familyOf(all), things: all.filter(({ id }) => inside.has(id)) };
};
