/** How a chosen table looks and is changed: most of what is said of it is meant for its cells. */
import type { ThingId } from '../brands';
import { kindOf, lineLooks, withList, type ListKind } from '../lists';
import type { Look, Page, Shape, TextLook, Thing } from '../model';
import { withoutLetters } from '../runs';
import { paramsOf, titleOf } from '../shapes/lanes';
import { familyOf, withInner } from '../shapes/place';
import { INHERIT } from '../shapes/tableEdges';
import { isTable, spotOf } from '../shapes/tables';
import { patched, withLook, withTextLook } from './edits';

const hasTitle = (table: Shape): boolean =>
  titleOf(table.box.width, table.box.height, paramsOf(table)) > 0;

/** The rows and cells of the tables among the things, and not what was put into the cells. */
export function partsOf(page: Page, ids: readonly ThingId[]): string[] {
  const family = familyOf(page.things);
  const tables = ids.filter((id) => isTable(family.byId.get(id)));
  return [...withInner(family, tables)].filter(
    (id) => spotOf(family, family.byId.get(id)) !== undefined,
  );
}

/** The look with the colors that a part of a table has from the whole, as the panel shows it. */
export function lookSeen(page: Page, shape: Shape): Look {
  const { look } = shape;
  if (isTable(shape)) return hasTitle(shape) ? look : { ...look, fill: look.body };
  if (look.stroke !== INHERIT) return look;
  const table = spotOf(familyOf(page.things), shape)?.grid.table;
  return { ...look, stroke: table?.look.stroke };
}

export function withTableLook(page: Page, ids: readonly ThingId[], change: Partial<Look>): Page {
  const { strokeWidth, dash } = change;
  const lines = {
    ...(strokeWidth === undefined ? {} : { strokeWidth }),
    ...(dash === undefined ? {} : { dash }),
    ...('sketch' in change ? { sketch: change.sketch } : {}),
  };
  const next = withLook(withLook(page, ids, change), partsOf(page, ids), lines);
  if (!('fill' in change)) return next;
  // Without a title there is only the room behind the cells to be filled
  return patched(next, ids, (thing: Thing) =>
    isTable(thing) && !hasTitle(thing)
      ? { ...thing, look: { ...thing.look, body: change.fill } }
      : thing,
  );
}

/** All of the text gets that look, also the letters that had another one of their own. */
export function withTableText(
  page: Page,
  ids: readonly ThingId[],
  change: Partial<TextLook>,
): Page {
  const all = [...ids, ...partsOf(page, ids)];
  return patched(withTextLook(page, all, change), all, (thing: Thing) =>
    thing.text.length === 0 ? thing : { ...thing, text: withoutLetters(thing.text, change) },
  );
}

/** The lines of the whole text as points of a list, or as none. */
export const withTableList = (
  page: Page,
  ids: readonly ThingId[],
  list: ListKind | undefined,
): Page =>
  patched(page, [...ids, ...partsOf(page, ids)], (thing: Thing) =>
    thing.text.length === 0 ? thing : { ...thing, text: withList(thing.text, list) },
  );
/** The kind of list that all of their texts are, and whether there is a text at all. */
export function listsSeen(
  page: Page,
  ids: readonly ThingId[],
): { readonly isWritten: boolean; readonly list: ListKind | undefined } {
  const all = new Set([...ids, ...partsOf(page, ids)]);
  const texts = page.things.filter(({ id, text }) => all.has(id) && text.length > 0);
  return {
    isWritten: texts.length > 0,
    list: kindOf(texts.flatMap(({ text }) => lineLooks(text))),
  };
}
