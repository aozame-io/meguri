import { ThingId, sure } from '../brands';
import { newId } from '../id';
import { newLayer, type Page, type Thing } from '../model';

const LAYER = sure(ThingId, 'layer');
/** The same each time the file is read, so that two who read it mean the same layer. */
const freeLayer = (ids: ReadonlySet<string>): ThingId => (ids.has(LAYER) ? newId() : LAYER);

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

/** The layer for what says none: the one at the back that holds more than other layers. */
function homeIn(things: readonly Thing[]): ThingId | undefined {
  const layers = things.filter(({ kind }) => kind === 'layer');
  const holders = new Set(layers.map(({ parent }) => parent));
  return layers.find(({ id }) => !holders.has(id))?.id;
}
const isLoose = ({ kind, parent }: Thing): boolean => kind !== 'layer' && parent === undefined;
/** With what says no layer in one, as the list of the layers and all that is done with them need it. */
export function onLayer(page: Page): Page {
  const parent = homeIn(page.things);
  if (parent === undefined || !page.things.some(isLoose)) return page;
  const things = page.things.map((thing) => (isLoose(thing) ? { ...thing, parent } : thing));
  return { ...page, things };
}
/** As it is written: what lies in the layer that reading gave the page does not say so, and its line stays as it was. */
export function offLayer(page: Page): Page {
  if (homeIn(page.things) !== LAYER) return page;
  const things = page.things.map((thing) =>
    thing.parent === LAYER && thing.kind !== 'layer' ? { ...thing, parent: undefined } : thing,
  );
  return { ...page, things };
}

export const soundPage = (page: Page): Page => ({ ...page, things: soundThings(page.things) });
