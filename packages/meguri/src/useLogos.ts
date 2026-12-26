/** Reads the icon sets whose pictures a drawing names, with the first such drawing, and draws it with them. */
import type { IconSet, Stage } from '@meguri-dev/core';
import { isNamed, knowLogos } from '@meguri-dev/core/internal';

import { useEffect, useState } from '#jsx';

/** Those that were read, or are being read. They stay for all drawings of the page. */
const known = new Map<IconSet, Promise<void> | 'ready'>();
async function reading(set: IconSet): Promise<void> {
  try {
    knowLogos(await set.read('en'));
    known.set(set, 'ready');
  } catch (error) {
    // Without a network, perhaps: our own pictures stay, and the next change of a drawing asks again
    known.delete(set);
    throw error;
  }
}

const NONE: readonly IconSet[] = [];
export function useLogos(stage: Stage | undefined, sets: readonly IconSet[] = NONE): void {
  const [, setCount] = useState(0);
  const pages = stage?.editor.diagram().pages;
  useEffect(() => {
    if (stage === undefined || pages === undefined) return undefined;
    let isGone = false;
    const start = async (set: IconSet): Promise<void> => {
      const read = known.get(set) ?? reading(set);
      if (read === 'ready') return;
      known.set(set, read);
      try {
        await read;
      } catch {
        return;
      }
      if (isGone) return;
      stage.editor.renew();
      setCount((count: number) => count + 1);
    };
    sets
      .filter(({ inFiles }) => pages.some(({ things }) => isNamed(things, inFiles)))
      .forEach((set) => void start(set));
    return () => {
      isGone = true;
    };
  }, [stage, pages, sets]);
}
