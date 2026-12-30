/**
 * What somebody writes into a file by hand, as an AI does, and leaves out what the editor would find by itself: a shape
 * without a place, and a line without an id. Both look as new ones do in the editor. Once the drawing is saved, all of it
 * is in the file.
 */
import { NO_THING, ThingId, sure } from '../brands';
import type { Size } from '../canvas/view';
import { namedAbove } from '../editor/drafts';
import { freshShape, isScreen, PLAIN_FRAME, SECTION, sizeOf } from '../editor/newShapes';
import { arrowOf } from '../looks';
import { isRaw } from '../loose';
import { NO_ARROW, type Page, type Thing } from '../model';
import type { Direction } from '../written/sketch';
import { newLine, newShape } from './fresh';
import { thingValue } from './ownWrite';
import { entry, number, wrong, type Entry, type Read } from './values';

const NOWHERE = { x: 0, y: 0, width: 0, height: 0 };
const PLACE = { thing: undefined, at: undefined, point: undefined };

/** The parts that say how a new thing looks, without those that say which one it is. */
function newOne(thing: Thing): Entry {
  const {
    id: _,
    parent: _parent,
    from: _from,
    to: _to,
    box: _box,
    ...rest
  } = entry(thingValue(thing), '');
  return rest;
}
/** A screen of an app by the name that the editor has for it: `"shape": "screen"`, or `phoneScreen`. */
const isShortScreen = (shape: unknown): shape is string =>
  typeof shape === 'string' && isScreen(shape) && shape !== SECTION && shape !== PLAIN_FRAME;
const news = new Map<string, Entry>();
/** Made once for each form: a large file has many of the same. */
function usualOf(kind: 'line' | 'shape', shape: string): Entry {
  const key = `${kind} ${shape}`;
  const known = news.get(key);
  if (known !== undefined) return known;
  const made =
    kind === 'line'
      ? newLine(NO_THING, PLACE, PLACE, 'around')
      : isShortScreen(shape)
        ? freshShape(shape, NO_THING, { ...NOWHERE, ...sizeOf(shape) })
        : newShape(shape, NO_THING, NOWHERE);
  const usual = newOne(made);
  news.set(key, usual);
  return usual;
}
/** `"from": "api"` for `"from": {"thing": "api"}`. */
const endIn = (value: unknown): unknown => (typeof value === 'string' ? { thing: value } : value);
/** `"end": "classic"` for `"end": {"head": "classic"}`. A name with `Hollow` at its end is not filled. */
const headIn = (value: unknown): unknown =>
  typeof value === 'string' ? arrowOf(value, NO_ARROW) : value;

/** The thing with all its parts, as if the editor had written it. One that has all of them stays as it is. */
export function wholeThing(value: unknown): unknown {
  if (!isRaw(value)) return value;
  const kind = value['kind'] ?? ('from' in value || 'to' in value ? 'line' : 'shape');
  if (kind === 'line') {
    const { from, to, start, end } = value;
    const isWhole = [from, to, start, end].every((part) => typeof part !== 'string');
    // The editor says the kind of all that it writes
    const isShort = !('id' in value && 'kind' in value);
    if (!isShort && isWhole) return value;
    const said = {
      ...value,
      kind,
      from: endIn(from),
      to: endIn(to),
      ...(start === undefined ? {} : { start: headIn(start) }),
      ...(end === undefined ? {} : { end: headIn(end) }),
    };
    return isShort ? over(usualOf('line', NO_THING), { id: '', ...said }) : said;
  }
  const isPlaced = Array.isArray(value['box']) && value['box'].length === 4;
  const { way, shape = 'rectangle' } = value;
  if (kind === 'shape' && isShortScreen(shape)) {
    const { width, height } = sizeOf(shape);
    const whole = over(usualOf('shape', shape), { ...value, kind });
    return { ...whole, shape: 'rectangle', box: value['box'] ?? [width, height] };
  }
  if (kind !== 'shape' || (isPlaced && 'kind' in value)) return value;
  if (way !== undefined || typeof shape !== 'string') return { ...value, kind };
  return over(usualOf('shape', shape), { ...value, kind, shape });
}
function over(usual: Entry, own: Entry): Entry {
  const look = (name: string): Entry => {
    const [before, after] = [usual[name], own[name]];
    if (before === undefined && after === undefined) return {};
    if (after !== undefined && !isRaw(after)) return { [name]: after };
    return { [name]: { ...(isRaw(before) ? before : {}), ...after } };
  };
  return { ...usual, ...own, ...look('look'), ...look('textLook') };
}

/** The ids of the screens that were told by such a name. */
export const shortScreens = (things: unknown): ReadonlySet<unknown> =>
  new Set(
    (Array.isArray(things) ? things : []).flatMap((one: unknown) =>
      isRaw(one) && isShortScreen(one['shape']) ? [one['id']] : [],
    ),
  );
/** Shapes that were read without a place, and the size of those that say one. */
export type Unplaced = Map<Thing, Size | undefined>;
/** A size in the place of a box: `[120, 60]`. */
export const readSize: Read<Size | undefined> = (value, at) => {
  if (value === undefined) return undefined;
  const parts: readonly unknown[] = Array.isArray(value) ? value : [];
  if (parts.length !== 2) throw wrong(at, '4 numbers, 2 for a size without a place, or left out');
  const [width = 0, height = 0] = parts.map((one) => number(one, at));
  if (width < 0 || height < 0) throw wrong(at, 'a size');
  return { width, height };
};

/**
 * Lines without an id get one by what they join, which is the same each time the file is read. They leave and come in the
 * way that the page is arranged, if it says one: those are put into `leaning`.
 */
export function withLineIds(
  { things, ...page }: Page,
  way: Direction | undefined,
  leaning: Set<ThingId>,
): Page {
  const leans = way && (way === 'right' || way === 'left' ? 'across' : 'down');
  if (things.every(({ kind, id }) => kind !== 'line' || id !== '')) return { ...page, things };
  const ids = new Set(things.map(({ id }) => id));
  const free = (name: ThingId): ThingId => {
    const count = [name, ...things.map((_, i) => sure(ThingId, `${name}-${String(i + 2)}`))];
    const id = count.find((one) => !ids.has(one)) ?? name;
    ids.add(id);
    return id;
  };
  return {
    ...page,
    things: things.map((thing) => {
      if (thing.kind !== 'line' || thing.id !== '') return thing;
      const id = free(sure(ThingId, `${thing.from.thing ?? 'free'}-${thing.to.thing ?? 'free'}`));
      if (leans !== undefined && thing.leans === undefined) leaning.add(id);
      return { ...thing, id, leans: thing.leans ?? leans };
    }),
  };
}

/** The name of a screen stands in the middle of it as long as nothing else is there, and then above it. */
export function withNamesAbove(
  page: Page,
  screens: ReadonlySet<unknown>,
  unplaced: Unplaced,
): Page {
  if (screens.size === 0) return page;
  const filled = new Set(page.things.flatMap(({ parent }) => parent ?? []));
  return {
    ...page,
    things: page.things.map((thing) => {
      if (thing.kind !== 'shape' || !screens.has(thing.id) || !filled.has(thing.id)) return thing;
      const named = namedAbove(thing);
      // They are known by the thing itself
      if (unplaced.has(thing)) {
        unplaced.set(named, unplaced.get(thing));
        unplaced.delete(thing);
      }
      return named;
    }),
  };
}
