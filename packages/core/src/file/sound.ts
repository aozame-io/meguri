import { newId } from '../id';
import { newLayer, type Page, type Thing } from '../model';

/** Things as an editor can work with them: each with an id of its own, and at least one layer. */
export function soundThings(read: readonly Thing[]): Thing[] {
  const ids = new Set<string>();
  const things: Thing[] = [];
  for (const thing of read) {
    // Two of one id cannot be told apart: the first keeps it
    const id = thing.id === '' || ids.has(thing.id) ? newId() : thing.id;
    ids.add(id);
    things.push(id === thing.id ? thing : { ...thing, id });
  }
  return things.some((thing) => thing.kind === 'layer') ? things : [newLayer(), ...things];
}

export const soundPage = (page: Page): Page => ({ ...page, things: soundThings(page.things) });
