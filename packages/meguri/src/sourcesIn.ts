/** Which other shapes a paint can be made of. */
import type { Commands, Editor, ThingId } from '@meguri-dev/core';

import { nameOfThing } from './outlineNames';
import type { DiagramWords } from './words';

/** The things of the page that can be a pattern, and how one is chosen on the drawing. */
export type Sources = {
  readonly all: readonly (readonly [id: ThingId, name: string])[];
  readonly isPicking: boolean;
  readonly pick: (done: (id: ThingId) => void) => void;
  readonly end: () => void;
};
/** A list of more would be of no use. */
const MOST = 200;
export function sourcesIn(editor: Editor, commands: Commands, words: DiagramWords): Sources {
  const { things } = editor.page();
  const naming = { words, components: commands.componentNames(), layers: new Map() };
  const layers = new Set(things.flatMap(({ id, kind }) => (kind === 'layer' ? [id] : [])));
  return {
    all: things
      .filter(
        (thing) => thing.kind === 'shape' && thing.parent !== undefined && layers.has(thing.parent),
      )
      .slice(-MOST)
      .toReversed()
      .map((thing) => [thing.id, nameOfThing(thing, naming)] as const),
    isPicking: commands.isPicking(),
    pick: (done) => commands.pickThing(done),
    end: () => commands.endPicking(),
  };
}
