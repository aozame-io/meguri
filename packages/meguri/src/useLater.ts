import { useEffect, useState } from '#jsx';

/** What is loaded only when it is on the page. Missing until then. Give the same `load` each time. */
export function useLater<T>(load: () => Promise<T>): T | undefined {
  const [loaded, setLoaded] = useState<{ it: T } | undefined>(undefined);
  useEffect(() => {
    let isGone = false;
    const begin = async (): Promise<void> => {
      const it = await load();
      if (!isGone) setLoaded({ it });
    };
    void begin();
    return () => {
      isGone = true;
    };
  }, [load]);
  return loaded?.it;
}
