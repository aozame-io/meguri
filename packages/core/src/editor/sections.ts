/** Sections: what goes around screens that belong together, as those of one part of an app. */
import type { ThingId } from '../brands';
import { boxAround, type Box } from '../canvas/geometry';
import { richOf, type Page, type Shape } from '../model';
import { around, familyOf, placeOf } from '../shapes/place';
import { rehomed } from './containers';
import { topmost } from './copies';
import type { Editor } from './editor';
import { inserted, patched } from './edits';
import { isGround } from './frames';
import { freshShape, SECTION, SECTION_ROOM } from './newShapes';

const corners = ({ x, y, width, height }: Box) => [
  { x, y },
  { x: x + width, y: y + height },
];

/** The section that a thing is, or that it stands in. */
export function sectionAt(page: Page, id: string | undefined): Shape | undefined {
  const family = familyOf(page.things);
  const thing = family.byId.get(id ?? '');
  if (thing === undefined) return undefined;
  const found = [thing, ...around(family, thing)].find(
    (one): one is Shape => one.kind === 'shape' && one.section === true,
  );
  return found !== undefined && isGround(family, found.id) ? found : undefined;
}

/** Makes a section large enough, on the right and below, for these that stand in it, and those around it for it. */
export function withRoom(page: Page, section: string, ids: readonly string[]): Page {
  const family = familyOf(page.things);
  const shape = family.byId.get(section);
  if (shape?.kind !== 'shape' || shape.rotation !== 0 || shape.collapsed) return page;
  const own = placeOf(family, shape).box;
  const boxes = ids.flatMap((id) => {
    const thing = family.byId.get(id);
    return thing?.kind === 'shape' ? corners(placeOf(family, thing).box) : [];
  });
  const all = boxAround(boxes);
  if (all === undefined) return page;
  const width = Math.max(own.width, all.x + all.width + SECTION_ROOM.side - own.x);
  const height = Math.max(own.height, all.y + all.height + SECTION_ROOM.side - own.y);
  if (width === own.width && height === own.height) return page;
  const next = patched(page, [section], (thing) =>
    thing.kind === 'shape' ? { ...thing, box: { ...thing.box, width, height } } : thing,
  );
  const outer = sectionAt(page, shape.parent);
  return outer === undefined ? next : withRoom(next, outer.id, [section]);
}

export function sectionCommands(editor: Editor) {
  /** The chosen things that stand on the sheet or in one section. */
  const loose = (): ThingId[] => {
    const { family, placed } = editor.scene();
    const ids = topmost(editor.page(), editor.selection()).filter((id) => {
      const shape = placed.get(id)?.shape;
      return shape !== undefined && shape.placed === undefined && isGround(family, shape.parent);
    });
    const homes = new Set(
      ids.map((id) => sectionAt(editor.page(), placed.get(id)?.shape.parent)?.id),
    );
    return homes.size === 1 ? ids : [];
  };
  return {
    canSection: (): boolean => loose().length > 0,
    /** Puts a section with that title around the chosen things, behind them. They stay where they are. */
    section(title: string): void {
      const ids = loose();
      const all = boxAround(ids.flatMap((id) => corners(editor.bounds([id]) ?? NOWHERE)));
      if (all === undefined) return;
      const { side, top } = SECTION_ROOM;
      const box = {
        x: all.x - side,
        y: all.y - top,
        width: all.width + 2 * side,
        height: all.height + top + side,
      };
      const page = editor.page();
      const home = sectionAt(page, editor.scene().family.byId.get(ids[0] ?? '')?.parent);
      const made = { ...freshShape(SECTION, editor.layer(), box), text: richOf(title) };
      // Behind all that is there, so that it covers nothing
      const first = page.things.findIndex(({ kind }) => kind !== 'layer');
      const put = inserted(page, [made]);
      const fresh = put.things.at(-1);
      const next =
        fresh === undefined ? put : { ...put, things: page.things.toSpliced(first, 0, fresh) };
      const homed = home === undefined ? next : rehomed(next, [made.id], home.id);
      const filled = rehomed(homed, ids, made.id);
      editor.edit(() => (home === undefined ? filled : withRoom(filled, home.id, [made.id])), {
        select: [made.id],
      });
    },
  };
}
const NOWHERE: Box = { x: 0, y: 0, width: 0, height: 0 };
