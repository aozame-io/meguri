/** What the actions of a link do to the page. */
import { RISE, type Entrance } from '../entrance';
import type { Action, Aim } from '../file/actions';
import { styleValueOf, withStyleChanges } from '../file/styleText';
import type { Page, Thing } from '../model';
import { around, familyOf, type Family } from '../shapes/place';
import type { Editor } from './editor';
import type { EditorState } from './editorState';
import { patched } from './edits';
import { openOf } from './tags';

/** What is other than in the drawing for the one who looks. */
export type Veil = {
  readonly hidden?: boolean;
  readonly opacity?: number;
  /** Keys of the look as a file has them. */
  readonly style?: Readonly<Record<string, string>>;
};
/** The veils of things, by id. */
export type Veils = ReadonlyMap<string, Veil>;
export const NO_VEILS: Veils = new Map();

const isMeant = (family: Family, thing: Thing, aim: Aim): boolean => {
  const { id, kind, tags = [] } = thing;
  const { cells, layers, tags: wanted, isAnyTag, excludeCells } = aim;
  const has = (tag: string): boolean => tags.includes(tag);
  return (
    !excludeCells.includes(id) &&
    (cells.includes(id) ||
      (cells.includes('*') && kind !== 'layer') ||
      (wanted.length > 0 && (isAnyTag ? wanted.some(has) : wanted.every(has))) ||
      (layers.length > 0 &&
        [thing, ...around(family, thing)].some((one) => layers.includes(one.id))))
  );
};
/** The things of the page that the action is for. */
export function meant(page: Page, action: Action): readonly Thing[] {
  if (action.does === 'only') return page.things.filter(({ tags = [] }) => tags.length > 0);
  if (!('aim' in action)) return [];
  const family = familyOf(page.things);
  return page.things.filter((thing) => isMeant(family, thing, action.aim));
}

/** Whether the action finds something to do on the page. */
export const isFor = (page: Page, action: Action): boolean =>
  action.does === 'viewbox' || meant(page, action).length > 0;

function veiled(thing: Thing, { hidden = thing.hidden, opacity, style }: Veil): Thing {
  const styled = style === undefined ? thing : withStyleChanges(thing, style);
  const { kind } = styled;
  return kind === 'layer' || opacity === undefined
    ? { ...styled, hidden }
    : { ...styled, hidden, look: { ...styled.look, opacity } };
}
const veiledAll = (page: Page, veils: Veils): Page =>
  patched(page, veils.keys(), (thing) => veiled(thing, veils.get(thing.id) ?? {}));

/** Things on their way up, and how far that is, from 0 to 1. */
export type Arriving = {
  readonly things: ReadonlyMap<string, Entrance['as']>;
  readonly share: number;
};
const arrivingOn = (page: Page, { things, share }: Arriving): Page =>
  patched(page, things.keys(), (thing) => {
    const as = things.get(thing.id);
    if (thing.kind === 'layer' || as === 'once') return thing;
    const { look } = thing;
    const paler = { ...look, opacity: look.opacity * share };
    // What lies in one that rises goes with it, and so do the lines
    const isInside = thing.parent !== undefined && things.has(thing.parent);
    if (thing.kind === 'line' || as !== 'rise' || isInside) return { ...thing, look: paler };
    const box = { ...thing.box, y: thing.box.y + RISE * (1 - share) };
    return { ...thing, look: paler, box };
  });

/** The page as the one who looks has it. As long as nothing changes, it is the same one. */
export function createVeiling(
  pageNow: () => Page,
  now: () => Pick<EditorState, 'fixed' | 'veils' | 'arriving'>,
): () => Page {
  let last: { page: Page; veils: Veils; arriving: Arriving | undefined; shown: Page } | undefined;
  return () => {
    const page = pageNow();
    const { fixed, veils, arriving } = now();
    if (!fixed || (veils.size === 0 && arriving === undefined)) return page;
    if (last?.page !== page || last.veils !== veils || last.arriving !== arriving) {
      const changed = veiledAll(page, veils);
      const shown = arriving === undefined ? changed : arrivingOn(changed, arriving);
      last = { page, veils, arriving, shown };
    }
    return last.shown;
  };
}

const withVeils = (before: Veils, more: Veils): Veils =>
  new Map([
    ...before,
    ...[...more].map(([id, next]): [string, Veil] => {
      const { style, ...old } = before.get(id) ?? {};
      const all = { ...style, ...next.style };
      return [id, { ...old, ...next, ...(Object.keys(all).length === 0 ? {} : { style: all }) }];
    }),
  ]);

/** Who only looks sees the change, and the drawing stays. Else it is an edit, one for all with the same `group`. */
export function veil(editor: Editor, veils: Veils, group: string): void {
  if (veils.size === 0) return;
  const change = (page: Page): Page => veiledAll(page, veils);
  const select = openOf(change(editor.seen()), editor.selection());
  if (!editor.state().fixed) {
    editor.edit(change, { select, group });
    return;
  }
  editor.set({ veils: withVeils(editor.state().veils, veils) });
  if (select.length !== editor.selection().length) editor.select(select);
}

/** The other one of two looks. Without a second one it is on or off, or what the drawing has. */
function otherStyle(
  now: Thing,
  drawn: Thing | undefined,
  { key, value, standard }: Extract<Action, { does: 'toggleStyle' }>,
): string {
  const current = styleValueOf(now, key) ?? standard;
  if (current !== standard) return standard;
  if (value !== undefined) return value;
  const own = drawn === undefined ? undefined : styleValueOf(drawn, key);
  if (own !== undefined && own !== standard) return own;
  return standard === '1' ? '0' : '1';
}

/** What the action makes of the things that it is for, where it changes them at once. */
export function veilsOf(page: Page, drawn: Page, action: Action): Veils {
  const things = meant(page, action);
  const each = (change: (thing: Thing) => Veil): Veils =>
    new Map(things.map((thing) => [thing.id, change(thing)]));
  const { does } = action;
  if (does === 'show' || does === 'hide') return each(() => ({ hidden: does === 'hide' }));
  if (does === 'toggle') return each(({ hidden }) => ({ hidden: !hidden }));
  if (does === 'only')
    return each(({ tags = [] }) => ({ hidden: !tags.some((tag) => action.tags.includes(tag)) }));
  if (does === 'style') return each(() => ({ style: { [action.key]: action.value } }));
  if (does !== 'toggleStyle') return NO_VEILS;
  const byId = new Map(drawn.things.map((thing) => [thing.id, thing]));
  return each((thing) => ({
    style: { [action.key]: otherStyle(thing, byId.get(thing.id), action) },
  }));
}
