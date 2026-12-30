/** What a page holds, as a list with things inside of things, and what is moved to another place in that list. */
import type { ThingId } from '../brands';
import { richOf, type Page, type Thing } from '../model';
import { familyOf, isLocked, isOnLine, isShown, withInner, type Family } from '../shapes/place';
import { isTable, ROW, spotOf } from '../shapes/tables';
import { nameOf } from './componentNames';
import { canHold, isHome, rehomed } from './containers';
import type { Editor } from './editor';
import { patched } from './edits';
import { layersOf, movedToLayer } from './layers';
import { mainsOf } from './linking';

/** One line of the list. */
export type Entry = {
  readonly id: ThingId;
  readonly thing: Thing;
  /** What lies in it, from the front to the back. Nothing for what cannot hold others. */
  readonly parts: readonly Entry[] | undefined;
  /** Whether it, or something that it lies in, is hidden or folded. */
  readonly isOut: boolean;
  /** Whether it, or something that it lies in, is locked. */
  readonly isLocked: boolean;
};
/** Where something goes in the list: before or after another entry, or into it. */
export type Spot = { readonly id: ThingId; readonly where: 'before' | 'after' | 'inside' };

/** Where the first one stands first on the sheet too: these are listed as they are read, and not from the front. */
const isRead = (thing: Thing | undefined): boolean =>
  thing?.kind === 'shape' && (thing.stack !== undefined || thing.shape === ROW || isTable(thing));

const made = new WeakMap<Thing, Entry>();
/** The same as before while nothing in it has changed, so that a list draws only what is new. */
function entryOf(family: Family, thing: Thing): Entry {
  const parts = entriesIn(family, thing);
  const isHolder = thing.kind === 'layer' || (thing.kind === 'shape' && thing.container);
  const before = made.get(thing);
  const isSame =
    before?.parts?.length === parts.length && before.parts.every((one, i) => one === parts[i]);
  const entry: Entry = {
    id: thing.id,
    thing,
    parts: parts.length > 0 || isHolder ? (isSame ? before.parts : parts) : undefined,
    isOut: !isShown(family, thing),
    isLocked: isLocked(family, thing),
  };
  if (
    before?.parts === entry.parts &&
    before?.isOut === entry.isOut &&
    before.isLocked === entry.isLocked
  )
    return before;
  made.set(thing, entry);
  return entry;
}
function entriesIn(family: Family, home: Thing): Entry[] {
  const inside = (family.within.get(home.id) ?? []).map((thing) => entryOf(family, thing));
  return isRead(home) ? inside : inside.toReversed();
}

const kept = new WeakMap<Page['things'], readonly Entry[]>();
/** What is on the page, the front first. The layers are in it where there is more than one. */
export function contentsOf(page: Page): readonly Entry[] {
  const known = kept.get(page.things);
  if (known !== undefined) return known;
  const family = familyOf(page.things);
  const layers = layersOf(page);
  const [only] = layers;
  // What lies in something that is not there is drawn, so it is listed too
  const strays = (family.within.get(undefined) ?? [])
    .filter(({ kind }) => kind !== 'layer')
    .map((thing) => entryOf(family, thing))
    .toReversed();
  const listed =
    layers.length === 1 && only !== undefined && !only.hidden && !only.locked
      ? entriesIn(family, only)
      : layers.toReversed().map((layer) => entryOf(family, layer));
  const entries = strays.length === 0 ? listed : [...strays, ...listed];
  kept.set(page.things, entries);
  return entries;
}

/** Whether something keeps its place in what it lies in: a cell of a table, a text on a line. */
const isBound = (family: Family, thing: Thing): boolean =>
  isOnLine(family, thing) ||
  spotOf(family, thing) !== undefined ||
  (thing.kind === 'shape' && (thing.placed !== undefined || thing.shape === ROW));

/** In another thing, at the same place of the sheet. */
function broughtInto(page: Page, id: ThingId, home: Thing): Page {
  const { byId } = familyOf(page.things);
  const thing = byId.get(id);
  if (thing === undefined || !isHome(byId.get(thing.parent ?? ''))) return page;
  if (home.kind === 'layer') return movedToLayer(page, [id], home.id);
  return home.kind === 'shape' && home.container && canHold(home)
    ? rehomed(page, [id], home.id)
    : page;
}

/** The page with a thing at another place of the list. Where it cannot be, all stays as it is. */
export function movedInList(page: Page, id: ThingId, { id: target, where }: Spot): Page {
  const family = familyOf(page.things);
  const [thing, other] = [family.byId.get(id), family.byId.get(target)];
  if (thing === undefined || other === undefined || thing.kind === 'layer') return page;
  if (withInner(family, [id]).has(target) || isBound(family, thing)) return page;
  const home = where === 'inside' ? other : family.byId.get(other.parent ?? '');
  if (
    home === undefined ||
    (where !== 'inside' && (other.kind === 'layer' || isBound(family, other)))
  )
    return page;
  const next = thing.parent === home.id ? page : broughtInto(page, id, home);
  const moved = familyOf(next.things).byId.get(id);
  // A line lies where its ends do, and other things do not go into everything
  if (moved === undefined || moved.parent !== home.id) return page;
  const rest = next.things.filter((one) => one.id !== id);
  const isAfter = isRead(home) ? where === 'after' : where === 'before';
  const at =
    where === 'inside'
      ? rest.findLastIndex((one) => one.parent === home.id || one.id === home.id) + 1
      : rest.findIndex((one) => one.id === target) + (isAfter ? 1 : 0);
  const things = [...rest.slice(0, at), moved, ...rest.slice(at)];
  return things.every((one, i) => one === page.things[i]) ? page : { ...page, things };
}

export function outlineCommands(editor: Editor) {
  /** What can be seen and changed can be chosen. */
  const canChoose = (id: string): boolean => {
    const family = familyOf(editor.page().things);
    const thing = family.byId.get(id);
    return thing !== undefined && isShown(family, thing) && !isLocked(family, thing);
  };
  return {
    /** What each component is called, by its id: a copy with no text of its own goes by that. */
    componentNames: (): ReadonlyMap<string, string> =>
      new Map(mainsOf(editor.diagram()).map((main) => [main.shape.id, nameOf(main) ?? ''])),
    contents: (): readonly Entry[] => contentsOf(editor.page()),
    /** Chooses an entry of the list, or with `adds` puts it to the others or takes it away again. */
    chooseEntry(id: ThingId, adds = false): void {
      const page = editor.page();
      const thing = familyOf(page.things).byId.get(id);
      if (thing?.kind === 'layer') editor.set({ layer: id });
      if (thing === undefined || thing.kind === 'layer' || !canChoose(id)) return;
      const before = editor.selection();
      if (!adds) editor.select([id]);
      else if (before.includes(id)) editor.select(before.filter((one) => one !== id));
      else editor.select([...before, id]);
    },
    /** Hides an entry or locks it, or takes that back. What cannot be chosen any more is not chosen. */
    putEntry(id: string, change: { hidden?: boolean; locked?: boolean }): void {
      const page = patched(editor.page(), [id], (thing) => ({ ...thing, ...change }));
      const family = familyOf(page.things);
      const select = editor.selection().filter((one) => {
        const thing = family.byId.get(one);
        return thing !== undefined && isShown(family, thing) && !isLocked(family, thing);
      });
      editor.edit(() => page, { select });
    },
    /** Gives an entry a name; an empty one takes it away again. The variants of a component have one name. */
    nameEntry(id: string, name: string): void {
      const thing = familyOf(editor.page().things).byId.get(id);
      const set = thing?.kind === 'shape' ? thing.component?.set : undefined;
      const called = (one: Thing): Thing => {
        const component = one.kind === 'shape' ? one.component : undefined;
        if (one.id !== id && (set === undefined || component?.set !== set)) return one;
        if (one.kind === 'layer') return { ...one, text: richOf(name) };
        if (one.kind === 'shape' && component !== undefined)
          return { ...one, component: { ...component, name } };
        return { ...one, name: name === '' ? undefined : name };
      };
      editor.editAll((diagram) => ({
        ...diagram,
        pages: diagram.pages.map((page) => ({ ...page, things: page.things.map(called) })),
      }));
    },
    canMoveEntry: (id: ThingId, to: Spot): boolean => {
      const page = editor.page();
      return !editor.state().fixed && movedInList(page, id, to) !== page;
    },
    moveEntry(id: ThingId, to: Spot): void {
      editor.edit((page) => movedInList(page, id, to));
    },
    /** One line up or down among those that lie in the same. */
    stepEntry(id: ThingId, by: 1 | -1): void {
      const { byId } = familyOf(editor.page().things);
      const beside = (entries: readonly Entry[]): readonly Entry[] | undefined =>
        entries.some((one) => one.id === id)
          ? entries
          : entries.map(({ parts = [] }) => beside(parts)).find((found) => found !== undefined);
      const list = beside(contentsOf(editor.page())) ?? [];
      const next = list[list.findIndex((one) => one.id === id) + by];
      if (next === undefined || byId.get(id) === undefined) return;
      editor.edit((page) =>
        movedInList(page, id, { id: next.id, where: by === 1 ? 'after' : 'before' }),
      );
    },
  };
}
