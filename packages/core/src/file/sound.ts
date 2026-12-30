import { ThingId, sure } from '../brands';
import { newId } from '../id';
import { newLayer, type Page, type Thing } from '../model';

/** The same each time the file is read, so that two who read it mean the same layer. */
const freeLayer = (ids: ReadonlySet<string>): ThingId =>
  ids.has('layer') ? newId() : sure(ThingId, 'layer');

/** Things as an editor can work with them: each with an id of its own, and at least one layer. */
export function soundThings(read: readonly Thing[]): Thing[] {
  const ids = new Set<string>();
  const things: Thing[] = [];
  read.forEach((thing) => {
    // Two of one id cannot be told apart: the first keeps it
    const id = thing.id === '' || ids.has(thing.id) ? newId() : thing.id;
    ids.add(id);
    things.push(id === thing.id ? thing : { ...thing, id });
  });
  return things.some((thing) => thing.kind === 'layer')
    ? things
    : [newLayer(freeLayer(ids)), ...things];
}

export const soundPage = (page: Page): Page => ({ ...page, things: soundThings(page.things) });
