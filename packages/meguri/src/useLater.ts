import { useEffect, useState } from '#jsx';

/** What came, by what loads it: the second time it is there at once. */
const come = new WeakMap<() => Promise<unknown>, { readonly it: unknown }>();

/** What `load` brings: nothing until it is there. `load` is a constant function outside the component. */
export function useLater<T>(load: () => Promise<T>): T | undefined {
  const [, setCount] = useState(0);
  useEffect(() => {
    if (come.has(load)) return undefined;
    let isGone = false;
    const begin = async (): Promise<void> => {
      come.set(load, { it: await load() });
      if (!isGone) setCount((count) => count + 1);
    };
    void begin();
    return () => {
      isGone = true;
    };
  }, [load]);
  // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- `load` をキーにして入れるのは、その `load` が返したものだけ
  return come.get(load)?.it as T | undefined;
}
