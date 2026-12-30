/** A drawing after its text was changed: what the text still tells keeps its look, its name and what it has no words for. */
import { NO_THING, type ThingId } from '../brands';
import { mixedRow, mixedTitle } from '../database/row';
import type { Measure } from '../draw/text';
import { plain, richOf, type Line, type Page, type Shape, type Thing } from '../model';
import { familyOf, withInner } from '../shapes/place';
import { colorsOf, inPlain, inSoft, isSoft } from '../soft';
import { keyedThings } from '../written/keys';
import { isInOrder, isScribed, placesAll, tellsEntities, waysIn } from '../written/scribe';
import { tellsDrizzle, tellsTables } from '../written/written';
import { removed } from './edits';
import { refitted } from './refitting';
import { rekeyed, renamedKeys } from './tellingNames';
import { inPlace, isMoved } from './tellingPlaces';

export type Way = { readonly route: Line['route']; readonly measure: Measure };

const same = (a: unknown, b: unknown): boolean =>
  a === b || JSON.stringify(a) === JSON.stringify(b);
const entriesOf = (value: object): Map<string, unknown> =>
  new Map<string, unknown>(Object.entries(value));

/** What says where a thing is. */
const PLACE = new Set(['parent', 'box', 'rotation', 'placed', 'via', 'shifts', 'textAt', 'textBy']);
/** `own` with what the text says differently now. All else is as somebody may have made it by hand. */
function mixed<T extends object>(own: T, was: object, is: object, isLaidOut: boolean): T {
  const [mine, before] = [entriesOf(own), entriesOf(was)];
  const changes = [...entriesOf(is)].filter(
    ([name, value]) =>
      name !== 'look' &&
      name !== 'textLook' &&
      name !== 'kept' &&
      !same(mine.get(name), value) &&
      ((isLaidOut && PLACE.has(name)) || !same(before.get(name), value)),
  );
  return changes.length === 0 ? own : { ...own, ...Object.fromEntries<unknown>(changes) };
}
/** Of a table and its columns also the parts of what is said: what SQL has no words for stays there. */
function mixedText(own: Thing, was: Thing, is: Thing): Thing['text'] {
  const mix = is.kind === 'shape' && is.shape === 'swimlane' ? mixedTitle : mixedRow;
  const [mine, before, now] = [plain(own.text), plain(was.text), plain(is.text)];
  const text = before === now ? mine : mix(mine, before, now);
  return text === mine ? own.text : richOf(text);
}
type Mixing = { readonly isLaidOut: boolean; readonly areTables: boolean };
function merged(
  own: Thing,
  was: Thing | undefined,
  is: Thing,
  { isLaidOut, areTables }: Mixing,
): Thing {
  // What is of another kind now has nothing in common with it but its name
  if (own.kind !== is.kind || (was !== undefined && was.kind !== is.kind)) return is;
  // One that has the whole way for itself now does not say so
  const place = is.kind === 'line' ? { ...is, shifts: is.shifts } : is;
  const told = mixed(own, was ?? {}, place, isLaidOut);
  const next =
    areTables && was !== undefined && own.kind === 'shape'
      ? { ...told, text: mixedText(own, was, is) }
      : told;
  if (next.kind === 'layer' || is.kind === 'layer') return next;
  const [chart, old] = [own, was].map((one) => (one?.kind === 'shape' ? one.chart : undefined));
  const before = was === undefined || was.kind === 'layer' ? undefined : was;
  return {
    ...next,
    // Its colors and the like are chosen by hand
    ...(next.kind === 'shape' && is.kind === 'shape' && chart !== undefined && is.chart
      ? { chart: mixed(chart, old ?? {}, is.chart, false) }
      : {}),
    look: mixed(next.look, before?.look ?? {}, is.look, false),
    textLook: mixed(next.textLook, before?.textLook ?? {}, is.textLook, false),
  };
}

type Keyed = ReadonlyMap<string, Thing>;
const byKey = (things: readonly Thing[]): Keyed =>
  // The first one keeps its name when somebody made a second one of it
  new Map(
    things.toReversed().flatMap((thing) => {
      const key = thing.told?.key;
      return key === undefined ? [] : [[key, thing] as const];
    }),
  );
/** Things that a text became, under the ids that those on the page have. */
function underIds(things: readonly Thing[], known: Keyed): Thing[] {
  const ids = new Map(
    things.map((thing) => [thing.id, known.get(thing.told?.key ?? '')?.id ?? thing.id]),
  );
  const idOf = <T extends ThingId | undefined>(id: T): ThingId | T => ids.get(id ?? NO_THING) ?? id;
  return things.map((thing): Thing => {
    const common = { id: idOf(thing.id), parent: idOf(thing.parent) };
    if (thing.kind !== 'line') return { ...thing, ...common };
    const { from, to } = thing;
    return {
      ...thing,
      ...common,
      from: { ...from, thing: idOf(from.thing) },
      to: { ...to, thing: idOf(to.thing) },
    };
  });
}

/** What the text of a group told until now, or nothing where that cannot be known. */
function toldBefore(group: Shape, way: Way): readonly Thing[] {
  try {
    return keyedThings(group.told?.text ?? '', { ...way, layer: group.id });
  } catch {
    return [];
  }
}

/** Whether the text gives one of the shapes another place or size. Then all are laid out again: else they would overlap. */
const isLaidOut = (now: readonly Thing[], before: Keyed): boolean =>
  now.some((thing) => {
    const was = before.get(thing.told?.key ?? '');
    return (
      thing.kind === 'shape' &&
      was?.kind === 'shape' &&
      !(same(was.box, thing.box) && was.parent === thing.parent)
    );
  });

/**
 * The page with what another text tells in the group. `renamed` are the keys before of what has other ones now. Throws a
 * `DiagramError` as `writtenThings` does.
 */
export function retold(
  page: Page,
  group: Shape,
  text: string,
  way: Way,
  renamed: ReadonlyMap<string, string> = new Map(),
): Page {
  const family = familyOf(page.things);
  const inside = withInner(family, [group.id]);
  const onPage = byKey(page.things.filter(({ id }) => id !== group.id && inside.has(id)));
  const old = group.told?.text ?? '';
  const areTables =
    (tellsTables(old) && tellsTables(text)) ||
    (tellsDrizzle(old) && tellsDrizzle(text)) ||
    (tellsEntities(old) && tellsEntities(text));
  const [toldThen, toldNow] = [
    toldBefore(group, way),
    keyedThings(text, { ...way, layer: group.id }),
  ];
  const names = areTables ? renamedKeys(toldThen, toldNow) : renamed;
  const known = rekeyed(onPage, names);
  const now = underIds(toldNow, known);
  const then = byKey(underIds(toldThen, onPage));
  const before = rekeyed(then, names);
  // What somebody put in its place stays there, as long as the text does not turn everything around
  const isHeld =
    (isScribed(text) || tellsDrizzle(text)) &&
    !isInOrder(text) &&
    !placesAll(text) &&
    waysIn(text) === waysIn(old) &&
    isMoved([...onPage.values()], then);
  const areLaidOut = isHeld || placesAll(text) || isLaidOut(now, before);
  const laid = isHeld ? inPlace(now, before, known) : now;
  const merging = laid.map((thing) => {
    const key = thing.told?.key ?? '';
    const own = known.get(key);
    return own === undefined
      ? thing
      : merged(inPlain(own), before.get(key), thing, {
          isLaidOut: areLaidOut,
          areTables,
        });
  });
  // What is new looks as the others do, and what became another kind of thing gets the color of that
  const soft = colorsOf(page.things) === 'soft' ? inSoft(merging) : merging;
  const next = merging.map((thing, i) => {
    const own = known.get(thing.told?.key ?? '');
    return own === undefined || isSoft(own) ? (soft[i] ?? thing) : thing;
  });
  const stays = new Set(next.map(({ id }) => id));
  const gone = [...onPage.values()].flatMap(({ id }) => (stays.has(id) ? [] : [id]));
  const things = page.things.flatMap((thing) => {
    if (thing.id === group.id) return [{ ...thing, told: { ...group.told, text } }, ...next];
    return stays.has(thing.id) ? [] : [thing];
  });
  return refitted(removed({ ...page, things }, gone), group.id);
}
