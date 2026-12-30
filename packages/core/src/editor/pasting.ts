/** Where things go that are pasted without a point: into what is chosen, at the place that they had in their own frame. */
import { NO_THING, type ThingId } from '../brands';
import { middle, minus, overlaps, type Point } from '../canvas/geometry';
import { onGrid } from '../canvas/grid';
import type { Thing } from '../model';
import type { Placed } from '../shapes/place';
import { chosenHome, middleSeen, type AddingOptions } from './adding';
import { rehomed } from './containers';
import { copiedInto } from './copies';
import type { Editor } from './editor';
import { moved } from './edits';
import { asideOf, isFrame, namedApart } from './frames';
import { behindInStack, slotted } from './stacks';

type PastingOptions = Pick<AddingOptions, 'put' | 'bring' | 'sight'> & {
  /** Whether a component with that id is in the drawing. */
  isMain: (id: ThingId) => boolean;
};

const isScreen = (thing: Thing): boolean =>
  thing.kind === 'shape' && thing.container && thing.clips === true;

export const pasteInto =
  (editor: Editor, { put, bring, sight, isMain }: PastingOptions) =>
  (things: readonly Thing[]): void => {
    const page = editor.page();
    const scene = editor.scene();
    const { family, placed } = scene;
    const inside = new Set(things.map(({ id }) => id));
    const tops = things.filter(({ parent }) => !inside.has(parent ?? NO_THING));
    /** Those that they were copied from, where they are on this page. */
    const known = tops.flatMap(({ id }) => family.byId.get(id) ?? []);
    const copy = copiedInto(page, things, { x: 0, y: 0 }, editor.layer(), isMain);
    const box = editor.boundsIn(copy.page, copy.ids);
    if (box === undefined) {
      put(copy);
      return;
    }
    const isAside =
      known.length === 0
        ? tops.every(isScreen) && scene.order.some((thing) => isFrame(family, thing))
        : known.every((thing) => isFrame(family, thing));
    if (isAside) {
      const last = scene.order.findLast((thing) => isFrame(family, thing));
      const beside =
        editor.bounds(known.length === 0 ? [last?.id ?? NO_THING] : known.map(({ id }) => id)) ??
        box;
      const by = asideOf(scene, beside, box, page.grid ? page.gridSize : 0);
      put({ page: namedApart(moved(copy.page, copy.ids, by), copy.ids), ids: copy.ids });
      bring(copy.ids);
      return;
    }

    const home = chosenHome(editor, inside);
    const from = placed.get(known[0]?.parent ?? NO_THING);
    /** The corner that they get, before others that stand just there. */
    const corner = (): Point => {
      const was = known.length > 0 && home?.shape.id === from?.shape.id;
      if (was) return box;
      if (from !== undefined && home !== undefined) {
        const at = { x: box.x + home.box.x - from.box.x, y: box.y + home.box.y - from.box.y };
        if (overlaps({ ...box, ...at }, home.box)) return at;
      }
      const to = home === undefined ? middle(sight()) : middleSeen(home.box, sight());
      return {
        x: onGrid(to.x - box.width / 2, page.gridSize),
        y: onGrid(to.y - box.height / 2, page.gridSize),
      };
    };
    let { x, y } = corner();
    const isTaken = ({ box: other }: Placed): boolean =>
      Math.abs(other.x - x) < 1 && Math.abs(other.y - y) < 1;
    const step = Math.max(page.gridSize, 1);
    const all = [...placed.values()].filter(({ shape }) => shape.id !== home?.shape.id);
    // oxlint-disable-next-line no-restricted-syntax -- goes on until a place is free
    while (all.some(isTaken)) {
      x += step;
      y += step;
    }
    const next = rehomed(
      moved(copy.page, copy.ids, minus({ x, y }, box)),
      copy.ids,
      home?.shape.id,
    );
    if (home?.shape.stack === undefined) {
      put({ page: next, ids: copy.ids });
      return;
    }
    // In an auto layout they come after those that they were copied from, or else last
    const isBeside = editor.selection().some((id) => inside.has(id));
    put({
      page: isBeside
        ? behindInStack(
            next,
            known.map(({ id }) => id),
            copy.ids,
          )
        : slotted(next, copy.ids, home.shape.id),
      ids: copy.ids,
    });
  };
