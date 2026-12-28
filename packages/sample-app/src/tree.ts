/** What lies in what, out of rows that say it of each other. */

/** The one that each lies in. It is missing where that is gone, and where the way up would lead back to it. */
export function parentsIn(
  all: readonly (readonly [id: string, parent: string | undefined])[],
): ReadonlyMap<string, string> {
  const known = new Map(all);
  const comesBack = (id: string, at: string | undefined, seen: readonly string[]): boolean =>
    at !== undefined &&
    !seen.includes(at) &&
    (at === id || comesBack(id, known.get(at), [...seen, at]));
  return new Map(
    all.flatMap(([id, parent]) =>
      parent !== undefined && known.has(parent) && !comesBack(id, parent, [])
        ? [[id, parent] as const]
        : [],
    ),
  );
}
