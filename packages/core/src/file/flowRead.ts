/** Opens a `*.flow.json` file: the screens of an app and the moves between them. */
import { NO_THING, type ThingId } from '../brands';
import { isRaw } from '../loose';
import type { Datum, Diagram, Line, Page, Shape, Thing } from '../model';
import { DiagramError } from './error';
import { nodeUnder } from './flowNodes';
import { flowPage, flowThings, NATIVE } from './flowThings';
import { VERSION } from './ownForm';
import { readPage, readThing } from './ownRead';
import { thingValue } from './ownWrite';
import { soundPage } from './sound';
import { entry, list, number, partsOf, thingId, type Entry, type Read } from './values';

/** Where the file holds what only this editor knows, in a node, in an edge and in the file. */
export const OWN = 'x-meguri';

/** Whether it is such a file: it has `nodes`, and does not say that it is one of our own form. */
export const isFlow = (file: unknown): file is Entry =>
  isRaw(file) && Array.isArray(file['nodes']) && !('type' in file);

const others = (data: readonly Datum[] | undefined): readonly Datum[] =>
  (data ?? []).filter(({ name }) => !NATIVE.has(name));

/** Where a line ends: at the screen that the file names, or at the shape on it that is kept beside. */
type EndOf = (node: ThingId | undefined, own: ThingId | undefined) => ThingId | undefined;

/**
 * The thing as the file shows it, with what is kept beside. `null` takes away what is usually there. What the file has a
 * place for is read from there, also when somebody changed it by hand.
 */
function withOwn(usual: Shape | Line, own: Entry, at: string, endOf: EndOf = (id) => id): Thing {
  const value: Entry = { ...entry(thingValue(usual), at), ...own, kind: usual.kind, id: usual.id };
  const parts = Object.entries(value).filter(([, part]) => part !== null);
  const read = readThing(Object.fromEntries(parts), at);
  const data =
    own['data'] === undefined ? usual.data : [...(usual.data ?? []), ...others(read.data)];
  if (read.kind !== 'line' || usual.kind !== 'line') return { ...read, data };
  const { from, to } = usual;
  return {
    ...read,
    data,
    from: { ...read.from, thing: endOf(from.thing, read.from.thing) },
    to: { ...read.to, thing: endOf(to.thing, read.to.thing) },
  };
}

/** Those that were added to the file by hand stand below the others, which have their places. */
function besides(shapes: readonly Shape[], hasPlace: readonly boolean[]): Shape[] {
  if (!hasPlace.includes(true) || !hasPlace.includes(false)) return [...shapes];
  const bottom = Math.max(
    ...shapes.flatMap(({ box }, i) => (hasPlace[i] === true ? [box.y + box.height] : [])),
  );
  const top = Math.min(...shapes.flatMap(({ box }, i) => (hasPlace[i] === true ? [] : [box.y])));
  return shapes.map((shape, i) =>
    hasPlace[i] === true
      ? shape
      : { ...shape, box: { ...shape.box, y: shape.box.y - top + bottom + 100 } },
  );
}

function ordered(usual: readonly Thing[], extra: readonly Thing[], order: readonly ThingId[]) {
  const all = new Map([...usual, ...extra].map((thing) => [thing.id, thing]));
  const [layer, ...rest] = usual;
  const found = order.flatMap((id) => all.get(id) ?? []);
  const named = new Set(order);
  // A layer that is not named was taken out. A node that is not was added by hand
  const more = [...rest, ...extra].filter(({ id }) => !named.has(id));
  return order.length === 0 && layer !== undefined
    ? [all.get(layer.id) ?? layer, ...more]
    : [...found, ...more];
}

const version: Read<number> = (value, at) => {
  const found = number(value, at);
  if (found > VERSION)
    throw new DiagramError('the drawing was made by a later version', { isNewer: true });
  return found;
};

/** Throws a `DiagramError` that says where the file is wrong. */
export function readFlow(file: Entry): Diagram {
  const usual = flowThings(file);
  const ownOf = (name: 'nodes' | 'edges', i: number): Entry =>
    partsOf(partsOf(file, '').get(name, list(entry), [])[i], `${name}[${String(i)}]`).get(
      OWN,
      entry,
      {},
    );
  const own = partsOf(partsOf(file, '').get(OWN, entry, {}), OWN);
  own.get('version', version, VERSION);
  const places: boolean[] = [];
  const shapes = usual.shapes.flatMap((shape, i) => {
    const beside = ownOf('nodes', i);
    places.push(beside['box'] !== undefined);
    const thing = withOwn(shape, beside, `nodes[${String(i)}].${OWN}`);
    return thing.kind === 'shape' ? [thing] : [];
  });
  const plain = flowPage(usual);
  const page = own.get(
    'page',
    (value, at) =>
      readPage({ id: plain.id, name: plain.name, things: [], ...entry(value, at) }, at),
    { ...plain, things: [] },
  );
  const nodes = besides(shapes, places);
  const extra = new Map(page.things.map((thing) => [thing.id, thing]));
  const endOf: EndOf = (node, name) => {
    const part = extra.get(name ?? NO_THING);
    return part?.kind === 'shape' && nodeUnder(part, nodes)?.id === node ? name : node;
  };
  const lines = usual.lines.map((line, i) =>
    withOwn(line, ownOf('edges', i), `edges[${String(i)}].${OWN}`, endOf),
  );
  const things = ordered(
    [usual.layer, ...nodes, ...lines],
    page.things,
    own.get('order', list(thingId), []),
  );
  const more = own.get<Page[]>('pages', list(readPage), []);
  return {
    pages: [{ ...page, things }, ...more].map(soundPage),
    kept: undefined,
    format: 'flow',
    flow: file,
  };
}
