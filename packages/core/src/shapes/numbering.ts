/** The numbers on the labels of things. */
import type { Thing } from '../model';
import type { Family } from './place';

const counts = new WeakMap<Family, ReadonlyMap<string, string>>();

/** Those that are counted, from the back to the front. One with a number of its own takes none away. */
function countedIn(family: Family): ReadonlyMap<string, string> {
  const known = counts.get(family);
  if (known !== undefined) return known;
  const inside = (id: string | undefined): readonly Thing[] =>
    (family.within.get(id) ?? []).flatMap((thing) =>
      thing.hidden ? [] : [[thing], inside(thing.id)].flat(),
    );
  const made = new Map(
    inside(undefined)
      .filter(({ number }) => number === '')
      .map(({ id }, i) => [id, String(i + 1)]),
  );
  counts.set(family, made);
  return made;
}

export const numberOf = (family: Family, { id, number }: Thing): string | undefined =>
  number === '' ? countedIn(family).get(id) : number;
