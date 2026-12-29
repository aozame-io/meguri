/** Diagrams that are made of a text, and made anew when that text is changed. */
import type { Only } from '../database/only';
import { mixedRow, mixedTitle } from '../database/row';
import type { Measure } from '../draw/text';
import { DiagramError } from '../file/error';
import { newShape, routeFor } from '../file/fresh';
import { drawnOn } from '../file/mermaid';
import { newId } from '../id';
import { plain, richOf, type Line, type Page, type Shape, type Thing } from '../model';
import { isPlant } from '../plant/text';
import { around, familyOf, withInner } from '../shapes/place';
import { keyedThings } from '../written/keys';
import { isInOrder, isScribed, scribed, waysIn } from '../written/scribe';
import { halfTypedLine, isMermaid, tellsTables, writtenThings } from '../written/written';
import type { Editor } from './editor';
import { removed } from './edits';
import { refitted } from './groups';
import { rekeyed, renamedKeys } from './tellingNames';
import { inPlace, isMoved } from './tellingPlaces';
import { gathered, scopeOf } from './tellingScope';
import { toldGroup } from './toldGroup';

type Way = { readonly route: Line['route']; readonly measure: Measure };

const same = (a: unknown, b: unknown): boolean =>
  a === b || JSON.stringify(a) === JSON.stringify(b);
const entriesOf = (value: object): Map<string, unknown> =>
  new Map<string, unknown>(Object.entries(value));

/** What says where a thing is. */
const PLACE = new Set(['parent', 'box', 'rotation', 'placed', 'via', 'textAt', 'textBy']);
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
  const told = mixed(own, was ?? {}, is, isLaidOut);
  const next =
    areTables && was !== undefined && own.kind === 'shape'
      ? { ...told, text: mixedText(own, was, is) }
      : told;
  if (next.kind === 'layer' || is.kind === 'layer') return next;
  const before = was === undefined || was.kind === 'layer' ? undefined : was;
  return {
    ...next,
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
  const idOf = <T extends string | undefined>(id: T): string | T => ids.get(id ?? '') ?? id;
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

/** The page with what another text tells in the group. Throws a `DiagramError` as `writtenThings` does. */
function retold(page: Page, group: Shape, text: string, way: Way): Page {
  const family = familyOf(page.things);
  const inside = withInner(family, [group.id]);
  const onPage = byKey(page.things.filter(({ id }) => id !== group.id && inside.has(id)));
  const old = group.told?.text ?? '';
  const areTables = tellsTables(old) && tellsTables(text);
  const [toldThen, toldNow] = [
    toldBefore(group, way),
    keyedThings(text, { ...way, layer: group.id }),
  ];
  const names = areTables ? renamedKeys(toldThen, toldNow) : new Map<string, string>();
  const known = rekeyed(onPage, names);
  const now = underIds(toldNow, known);
  const then = byKey(underIds(toldThen, onPage));
  const before = rekeyed(then, names);
  // What somebody put in its place stays there, as long as the text does not turn everything around
  const isHeld =
    (isScribed(text) || areTables) &&
    !isInOrder(text) &&
    waysIn(text) === waysIn(old) &&
    isMoved([...onPage.values()], then);
  const next = (isHeld ? inPlace(now, before, known) : now).map((thing) => {
    const key = thing.told?.key ?? '';
    const own = known.get(key);
    return own === undefined
      ? thing
      : merged(own, before.get(key), thing, {
          isLaidOut: isHeld || isLaidOut(now, before),
          areTables,
        });
  });
  const stays = new Set(next.map(({ id }) => id));
  const gone = [...onPage.values()].flatMap(({ id }) => (stays.has(id) ? [] : [id]));
  const things = page.things.flatMap((thing) => {
    if (thing.id === group.id) return [{ ...thing, told: { ...group.told, text } }, ...next];
    return stays.has(thing.id) ? [] : [thing];
  });
  return refitted(removed({ ...page, things }, gone), group.id);
}

const isTeller = (thing: Thing): thing is Shape =>
  thing.kind === 'shape' && thing.told?.text !== undefined;
/** The group with the text that all of the things come from. */
function toldAround(page: Page, ids: readonly string[]): Shape | undefined {
  const family = familyOf(page.things);
  const groups = ids.map((id) => {
    const thing = family.byId.get(id);
    return thing === undefined ? undefined : [thing, ...around(family, thing)].find(isTeller);
  });
  return groups.every((group) => group === groups[0]) ? groups[0] : undefined;
}

type TellingOptions = {
  readonly stamp: (things: readonly Thing[]) => void;
  /** Whether all of a thing is on the screen. */
  readonly isInSight: (id: string) => boolean;
  readonly bring: (ids: readonly string[]) => void;
};
export function tellingCommands(editor: Editor, { stamp, isInSight, bring }: TellingOptions) {
  const way = (): Way => ({ route: routeFor(editor.diagram()), measure: editor.measure });
  /** The text of a group as the page has it now, and the page where all that it is about has its keys. */
  type Now = { readonly page: Page; readonly group: Shape };
  const cache = new WeakMap<Page, Map<string, Now>>();
  const nowOf = (page: Page, group: Shape): Now => {
    const known = cache.get(page)?.get(group.id);
    if (known !== undefined) return known;
    const scope = scopeOf(page, group);
    const found = scribed(group.told?.text ?? '', scope, { ...way(), layer: group.id });
    const mended = found === undefined ? page : gathered(page, group, scope, found.keys);
    const own = found === undefined ? group : { ...group, told: { text: found.text } };
    const now = { page: mended, group: own };
    cache.set(page, (cache.get(page) ?? new Map<string, Now>()).set(group.id, now));
    return now;
  };
  const told = (): Shape | undefined => {
    const group = toldAround(editor.page(), editor.selection());
    return group === undefined ? undefined : nowOf(editor.page(), group).group;
  };
  /** The page before somebody began to type in the text of a group, and after the last letter. */
  let writing: { group: string; before: Page; after: Page; step: string } | undefined;
  const thingsIn = (text: string): readonly Thing[] => {
    const home = { ...way(), layer: editor.layer() };
    // The screens of a flow are no parts of anything
    return editor.diagram().format === 'flow'
      ? writtenThings(text, home)
      : toldGroup(text, editor.page(), home);
  };
  return {
    /** What a text of Mermaid or PlantUML tells, or nothing for any other text; that of tables also from SQL. */
    toldIn(text: string, only?: Only): readonly Thing[] | undefined {
      try {
        return isMermaid(text) || isPlant(text) || only !== undefined ? thingsIn(text) : undefined;
      } catch {
        return undefined;
      }
    },
    /** Puts what a text tells below all that is on the page, in a group that keeps the text. Throws a `DiagramError`. */
    tell(text: string): void {
      stamp(thingsIn(text));
    },
    /**
     * The group with the text that the chosen things come from. The text says what the drawing does now, where that kind
     * of text can be written.
     */
    told,
    /** Changes the text of what is chosen, and what was made of it. Throws a `DiagramError`. */
    retell(text: string): void {
      const group = toldAround(editor.page(), editor.selection());
      if (group === undefined || editor.state().fixed) return;
      const now = nowOf(editor.page(), group);
      if (now.group.told?.text === text) return;
      const page = retold(now.page, now.group, text, way());
      editor.edit(() => page, { select: [group.id] });
    },
    /** The group of what is chosen, or else the only one on the page: its text can stand beside the drawing. */
    toldHere(): Shape | undefined {
      const chosen = told();
      if (chosen !== undefined) return chosen;
      const [group, ...others] = editor.page().things.filter(isTeller);
      return group === undefined || others.length > 0
        ? undefined
        : nowOf(editor.page(), group).group;
    },
    /**
     * The text of a group while it is typed. All until `endWriting` is one step, and each time the page is made of the one
     * before it: what a half-typed name took away is there again with its place and look. Throws a `DiagramError`.
     */
    write(id: string, text: string): void {
      const page = editor.page();
      if (writing?.group !== id || writing.after !== page)
        writing = { group: id, before: page, after: page, step: `write ${newId()}` };
      const { before, step } = writing;
      const group = before.things.find((thing) => thing.id === id);
      if (group === undefined || !isTeller(group) || editor.state().fixed) return;
      const line = halfTypedLine(text, group.told?.text ?? '');
      if (line !== undefined) throw new DiagramError('the SQL breaks off there', { line });
      const now = nowOf(before, group);
      const next =
        now.group.told?.text === text ? before : retold(now.page, now.group, text, way());
      const wasInSight = isInSight(id);
      editor.edit(() => next, { group: step });
      writing = { ...writing, after: editor.page() };
      // It grows out of sight while it is written. Who looks at a part of it goes on to do so
      if (wasInSight) bring([id]);
    },
    endWriting(): void {
      writing = undefined;
    },
    /** Puts all that is seen on the page into a group with a text of Mermaid, so that both can be changed. */
    makeTold(): void {
      const page = editor.page();
      const { scope, header } = drawnOn(page);
      const empty = newShape('group', editor.layer(), { x: 0, y: 0, width: 0, height: 0 });
      const found = scribed(header, scope, { ...way(), layer: empty.id });
      if (found === undefined || found.keys.size === 0)
        throw new DiagramError('nothing on the page can be told in Mermaid');
      const group: Shape = { ...empty, told: { text: found.text } };
      const things = [...page.things, group];
      const whole = { family: familyOf(things), things: scope.things };
      const next = refitted(gathered({ ...page, things }, group, whole, found.keys), group.id);
      editor.edit(() => next, { select: [group.id] });
    },
  };
}
