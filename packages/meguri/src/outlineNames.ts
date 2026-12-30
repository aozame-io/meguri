/** What the things of a page are called where they are listed. */
import type { Thing } from '@meguri-dev/core';
import { plain, type Entry } from '@meguri-dev/core/internal';

import { kindNameOf } from './describe';
import type { DiagramWords } from './words';

export type Naming = {
  words: DiagramWords;
  components: ReadonlyMap<string, string>;
  layers: ReadonlyMap<string, string>;
};
/** What a thing is called in the list: by its name or that of its component, by what is written on it, or by its form. */
export function nameOfThing(thing: Thing, { words, components, layers }: Naming): string {
  if (thing.kind === 'layer') return layers.get(thing.id) ?? words.layer;
  const names = [
    thing.name,
    thing.kind === 'shape' ? thing.component?.name : undefined,
    plain(thing.text).trim().split('\n')[0],
    components.get(thing.copyOf ?? ''),
  ];
  const own = names.find((name) => name !== undefined && name.trim() !== '');
  return own ?? kindNameOf(thing, words);
}

/** What of the list has a name with these words in it, with all that it lies in. */
export const foundIn = (
  entries: readonly Entry[],
  words: string,
  naming: Naming,
): readonly Entry[] =>
  entries.flatMap((entry): readonly Entry[] => {
    const { parts } = entry;
    const inside = parts === undefined ? [] : foundIn(parts, words, naming);
    if (inside.length > 0) return [{ ...entry, parts: inside }];
    return nameOfThing(entry.thing, naming).toLowerCase().includes(words)
      ? [{ ...entry, parts: undefined }]
      : [];
  });
/** The ids of all that has something in it. */
export const holdersIn = (entries: readonly Entry[]): readonly string[] =>
  entries.flatMap(({ id, parts }) => (parts === undefined ? [] : [id, ...holdersIn(parts)]));
