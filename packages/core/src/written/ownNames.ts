/** The names that tables or columns can have in a text, where each name is there only once. */
type Named = { readonly name: string };
const idOf = ({ name }: Named): string => name.toLowerCase();

/** Those that the text tells already, under the new names that are free. All others keep the name that they had. */
function settled<T extends Named>(all: readonly (readonly [T, string])[]): T[] {
  const has = (one: T, old: string): boolean => idOf(one) === old.toLowerCase();
  const holders = new Map(all.toReversed().map(([one]) => [idOf(one), one]));
  // Who had a name before goes first
  all.forEach(([one, old]) => {
    if (has(one, old)) holders.set(idOf(one), one);
  });
  const isFree = (one: T): boolean => one.name !== '' && holders.get(idOf(one)) === one;
  // One that goes back to its old name can be in the way of another one there
  return all.every(([one]) => isFree(one))
    ? all.map(([one]) => one)
    : settled(all.map(([one, old]) => [isFree(one) ? one : { ...one, name: old }, old]));
}
/**
 * Each of them with a name of its own. One that the text tells must not go from it because its new name is empty or that of
 * another one: the text can say more of it than the drawing. What is new there waits for a name that is free.
 */
export function ownNames<T extends Named>(
  all: readonly T[],
  oldOf: (one: T) => string | undefined,
): T[] {
  const known = all.flatMap((one) => {
    const old = oldOf(one);
    return old === undefined ? [] : [[one, old] as const];
  });
  const kept = settled(known);
  const taken = new Set(kept.map(idOf));
  const fresh = all.filter((one) => {
    if (oldOf(one) !== undefined || one.name === '' || taken.has(idOf(one))) return false;
    taken.add(idOf(one));
    return true;
  });
  return [...kept, ...fresh];
}
