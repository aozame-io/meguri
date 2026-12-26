/** What the actions of a link do to the page. */
import { RISE, type Entrance } from '../entrance';
import type { Action, Aim } from '../file/actions';
import type { Page, Thing } from '../model';
import type { Editor } from './editor';
import type { EditorState } from './editorState';
import { patched } from './edits';
import { openOf } from './tags';

/** Whether things are hidden for the one who looks, by id, where that is not as the drawing has it. */
export type Veils = ReadonlyMap<string, boolean>;
export const NO_VEILS: Veils = new Map();

const isMeant = ({ id, kind, tags = [] }: Thing, aim: Aim): boolean =>
  !aim.excludeCells.includes(id) &&
  (aim.cells.includes(id) ||
    (aim.cells.includes('*') && kind !== 'layer') ||
    tags.some((tag) => aim.tags.includes(tag)));
const meant = (page: Page, aim: Aim): Thing[] => page.things.filter((thing) => isMeant(thing, aim));

/** Whether the action finds something on the page. */
export const isFor = (page: Page, action: Action): boolean =>
  action.does !== 'open' && page.things.some((thing) => isMeant(thing, action.aim));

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
      const veiled = patched(page, [...veils.keys()], (thing) => ({
        ...thing,
        hidden: veils.get(thing.id) ?? thing.hidden,
      }));
      const shown = arriving === undefined ? veiled : arrivingOn(veiled, arriving);
      last = { page, veils, arriving, shown };
    }
    return last.shown;
  };
}

/** Does all in their order, and gives what has come up; `open` is asked to open a link. */
export function act(
  editor: Editor,
  actions: readonly Action[],
  open: (link: string) => void,
): readonly string[] {
  const { fixed } = editor.state();
  const shown = new Set<string>();
  actions.forEach((action) => {
    if (action.does === 'open') {
      open(action.link);
      return;
    }
    const page = editor.seen();
    const things = meant(page, action.aim);
    const ids = things.map(({ id }) => id);
    if (action.does === 'select') {
      editor.select(openOf(page, ids));
      return;
    }
    const hides = new Map(
      things.map(({ id, hidden }) => [
        id,
        action.does === 'toggle' ? !hidden : action.does === 'hide',
      ]),
    );
    hides.forEach((hidden, id) => {
      if (hidden) shown.delete(id);
      else shown.add(id);
    });
    const change = (one: Page): Page =>
      patched(one, ids, (thing) => ({ ...thing, hidden: hides.get(thing.id) ?? thing.hidden }));
    const select = openOf(change(page), editor.selection());
    if (fixed) {
      editor.set({ veils: new Map([...editor.state().veils, ...hides]) });
      if (select.length !== editor.selection().length) editor.select(select);
    } else editor.edit(change, { select });
  });
  return [...shown];
}
