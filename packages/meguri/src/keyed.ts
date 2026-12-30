/** A name for each, which stays the same when another one changes. */
export function keyed<T>(all: readonly T[], sayingOf: (one: T) => string): [key: string, one: T][] {
  const counts = new Map<string, number>();
  return all.map((one) => {
    const said = sayingOf(one);
    const count = (counts.get(said) ?? 0) + 1;
    counts.set(said, count);
    return [`${String(count)} ${said}`, one];
  });
}
