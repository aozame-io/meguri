/** Tables and columns that have another name in the SQL or the ER diagram now: they are the same ones, with their places and looks. */
import { NO_THING } from '../brands';
import type { Thing } from '../model';

const keyOf = (thing: Thing | undefined): string => thing?.told?.key ?? '';
type Named = {
  readonly key: string;
  readonly name: string;
  /** What else is said of it, by which one is told from another. */
  readonly says: readonly string[];
};
/** One that is gone, and one that is new in the same place: after the same other one that both texts have. */
function pairs(old: readonly Named[], now: readonly Named[]): [Named, Named][] {
  const both = new Set(old.map(({ name }) => name)).intersection(
    new Set(now.map(({ name }) => name)),
  );
  const apart = (all: readonly Named[]): { one: Named; after: string }[] => {
    let after = '';
    return all.flatMap((one) => {
      if (!both.has(one.name)) return [{ one, after }];
      after = one.name;
      return [];
    });
  };
  const fresh = apart(now);
  const taken = new Set<Named>();
  return apart(old).flatMap(({ one, after }): [Named, Named][] => {
    const likeness = ({ says }: Named): number =>
      says.filter((what) => one.says.includes(what)).length;
    const [found] = fresh
      .filter((other) => other.after === after && !taken.has(other.one))
      .toSorted((a, b) => likeness(b.one) - likeness(a.one));
    if (found === undefined) return [];
    taken.add(found.one);
    return [[one, found.one]];
  });
}

const tablesIn = (things: readonly Thing[]): Named[] =>
  things.flatMap((thing) => {
    if (thing.kind !== 'shape' || thing.shape !== 'swimlane') return [];
    const says = rowsIn(things, thing.id, keyOf(thing)).map(({ name }) => name);
    return [{ key: keyOf(thing), name: keyOf(thing), says }];
  });
const rowsIn = (things: readonly Thing[], table: string | undefined, name: string): Named[] =>
  things.flatMap((thing) =>
    thing.kind === 'shape' && thing.parent === table && table !== undefined
      ? [{ key: keyOf(thing), name: keyOf(thing).slice(name.length + 1), says: [] }]
      : [],
  );

const idsIn = (things: readonly Thing[]): Map<string, string> =>
  new Map(things.toReversed().map((thing) => [keyOf(thing), thing.id]));
/** The keys that things had in the text before, by those that they have now. Only of those that are called otherwise. */
export function renamedKeys(old: readonly Thing[], now: readonly Thing[]): Map<string, string> {
  const [oldIds, nowIds] = [idsIn(old), idsIn(now)];
  const [oldTables, nowTables] = [tablesIn(old), tablesIn(now)];
  const keys = new Map<string, string>();
  const same = oldTables.flatMap((one): [Named, Named][] => {
    const other = nowTables.find(({ key }) => key === one.key);
    return other === undefined ? [] : [[one, other]];
  });
  [...same, ...pairs(oldTables, nowTables)].forEach(([was, is]) => {
    keys.set(is.key, was.key);
    const [oldRows, nowRows] = [
      rowsIn(old, oldIds.get(was.key), was.key),
      rowsIn(now, nowIds.get(is.key), is.key),
    ];
    nowRows.forEach(({ key, name }) => {
      const before = oldRows.find((row) => row.name === name);
      if (before !== undefined) keys.set(key, before.key);
    });
    pairs(oldRows, nowRows).forEach(([a, b]) => {
      keys.set(b.key, a.key);
    });
  });
  const byId = new Map(now.map((thing) => [thing.id, thing]));
  now.forEach((line) => {
    if (line.kind !== 'line') return;
    const ends = [line.from, line.to].map(({ thing }) => keyOf(byId.get(thing ?? NO_THING)));
    const more = keyOf(line).slice(ends.join('>').length);
    keys.set(keyOf(line), `${ends.map((end) => keys.get(end) ?? end).join('>')}${more}`);
  });
  return new Map([...keys].filter(([is, was]) => is !== was));
}

/** The things by the keys that they have now. */
export function rekeyed(
  all: ReadonlyMap<string, Thing>,
  keys: ReadonlyMap<string, string>,
): Map<string, Thing> {
  const left = new Set(keys.values());
  const found = [...keys].flatMap(([is, was]): [string, Thing][] => {
    const thing = all.get(was);
    return thing === undefined ? [] : [[is, thing]];
  });
  return new Map([...[...all].filter(([key]) => !left.has(key)), ...found]);
}
