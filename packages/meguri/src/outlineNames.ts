/** What the things of a page are called where they are listed. */
import type { Thing } from '@meguri-dev/core';
import { plain } from '@meguri-dev/core/internal';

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
