import type { IconSet, SetPart } from '@meguri-dev/core';

import { useRef, useState } from '#jsx';

export type ReadSet = {
  readonly set: IconSet;
  /** What is in it, once it was read. */
  readonly parts: readonly SetPart[] | 'reading' | 'unread';
};
export type IconSets = {
  readonly all: readonly ReadSet[];
  /** Reads one that is needed now. What was read once stays. */
  readonly read: (set: IconSet) => void;
};

const NONE: readonly IconSet[] = [];
/** The sets of the app. None of them is read before the reader wants to see something of it. */
export function useIconSets(sets: readonly IconSet[] = NONE, locale = 'en'): IconSets {
  const [known, setKnown] = useState<ReadonlyMap<string, ReadSet['parts']>>(new Map());
  // What was asked for: the state comes a moment later
  const askedRef = useRef(new Set<string>());
  const keyOf = ({ name }: IconSet): string => `${locale} ${name}`;
  const load = async (set: IconSet): Promise<void> => {
    const key = keyOf(set);
    if (askedRef.current.has(key)) return;
    askedRef.current.add(key);
    const put = (parts: ReadSet['parts']): void => {
      setKnown((before: ReadonlyMap<string, ReadSet['parts']>) => new Map(before).set(key, parts));
    };
    put('reading');
    try {
      put(await set.read(locale));
    } catch {
      // Without a network, perhaps. It is asked for again the next time
      askedRef.current.delete(key);
      put('unread');
    }
  };
  return {
    all: sets.map((set) => ({ set, parts: known.get(keyOf(set)) ?? 'reading' })),
    read(set) {
      void load(set);
    },
  };
}
