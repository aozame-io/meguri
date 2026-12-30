/** Makes a table that was drawn freely what it was before, with all that it says by now. */
import { NO_THING } from '../brands';
import { add } from '../canvas/geometry';
import { rowsOf } from '../database/tables';
import { broken, type Measure } from '../draw/text';
import { heightOf } from '../draw/textLines';
import { newShape } from '../file/fresh';
import { newId } from '../id';
import { plain, richOf, type Page, type Shape } from '../model';
import { familyOf } from '../shapes/place';
import { boxFor } from '../written/sizes';
import { beforeOf, isSaid, type Before } from './before';
import { newRow } from './dataRows';
import { tableLook, tableTextLook } from './drawnTables';
import { retied } from './edits';
import { followed } from './kinds';

/** What a shape is by its form, and not by what is known of it. */
const formOf = (was: Shape): Partial<Shape> => ({
  shape: was.shape,
  way: was.way,
  params: was.params,
  flipX: was.flipX,
  flipY: was.flipY,
  container: was.container,
  collapsed: was.collapsed,
  foldable: was.foldable,
  otherSize: was.otherSize,
  stack: was.stack,
  sizing: was.sizing,
});
type Freed = Before & { readonly thing: Shape };
const shapeBefore = (shape: Shape): Freed | undefined => {
  const before = beforeOf(shape);
  return before?.thing.kind === 'shape' ? { ...before, thing: before.thing } : undefined;
};

/** A row as the text that it was. `home` is the table that it lay on, or in. */
export function freedRow(row: Shape, home: Shape | undefined): Shape {
  const before = shapeBefore(row);
  if (before === undefined) return { ...row, means: undefined };
  const { thing: was, said } = before;
  const made = newRow(NO_THING, '', 0).textLook;
  const isInside = home === undefined || was.parent !== undefined;
  return {
    ...row,
    ...formOf(was),
    parent: isInside ? row.parent : home.parent,
    box:
      home === undefined ? row.box : isInside ? was.box : { ...was.box, ...add(was.box, home.box) },
    rotation: was.rotation,
    text: isSaid(plain(row.text), said) ? was.text : row.text,
    look: followed(row.look, newRow(NO_THING, '', 0).look, was.look),
    textLook: followed(row.textLook, made, was.textLook),
    means: undefined,
  };
}

/** For a table whose shape is not known any more: a box with its texts. */
function boxOf(table: Shape): Freed {
  const thing: Shape = {
    ...newShape('rectangle', NO_THING, table.box),
    look: table.look,
  };
  return { thing, said: '', others: [], rows: [] };
}
export function freedTable(page: Page, table: Shape, measure: Measure): Page {
  const family = familyOf(page.things);
  const { thing: was, said, others } = shapeBefore(table) ?? boxOf(table);
  const rows = rowsOf(family, table, true) ?? [];
  const own = rows.filter((row) => row.means?.as === 'column');
  const loose = rows.filter((row) => row.means?.as !== 'column');
  const title = plain(table.text);
  const now = [title, ...loose.map(({ text }) => plain(text))].join('\n');
  const isSame = isSaid(now, said);
  // Where the parts were shapes by themselves, new ones are so too
  const isApart = own.length > 0 || others.length > 0;
  const titleIsOwn = plain(was.text).trim() !== '';
  const changed = isApart ? richOf(titleIsOwn || others.length === 0 ? title : '') : richOf(now);
  const text = isSame ? was.text : changed;
  const lines = isSame ? [] : broken(text, was.textLook, measure);
  const least = boxFor(was.shape, {
    width: Math.max(0, ...lines.map(({ width }) => width)),
    height: heightOf(lines),
  });
  const shape: Shape = {
    ...table,
    ...formOf(was),
    box: {
      ...table.box,
      width: isSame ? was.box.width : Math.max(was.box.width, least.width),
      height: isSame ? was.box.height : Math.max(was.box.height, least.height),
    },
    text,
    look: followed(table.look, tableLook(was), was.look),
    textLook: followed(table.textLook, tableTextLook(was), was.textLook),
    means: undefined,
  };
  /** On the table, where it does not lie in it. */
  const outside = (one: Shape): Shape => ({
    ...one,
    parent: table.parent,
    box: { ...one.box, ...add(one.box, table.box) },
    // The width that a row had by its table is its own now
    sizing: one.sizing?.width === 'fill' ? undefined : one.sizing,
  });
  const back = isSame ? others : titleIsOwn ? [] : others.slice(0, 1);
  const putBack = (one: Shape): Shape => {
    const id = family.byId.has(one.id) ? newId() : one.id;
    const put = { ...one, id, text: isSame ? one.text : richOf(title) };
    return one.parent === undefined ? outside(put) : { ...put, parent: table.id };
  };
  const texts = isSame || !isApart ? [] : loose.map(outside);
  const taken = new Map([
    ...own.map((row) => [row.id, freedRow(row, table)] as const),
    ...texts.map((row) => [row.id, row] as const),
  ]);
  const gone = loose.filter(({ id }) => !taken.has(id)).map(({ id }) => id);
  const goneIds = new Set(gone);
  const whole = [shape, ...back.map(putBack)];
  const things = retied(page, gone, table.id).things.flatMap((thing) => {
    if (thing.id === table.id) return whole;
    if (goneIds.has(thing.id)) return [];
    const other = taken.get(thing.id);
    if (other !== undefined) return [other];
    // What was put into the table cannot lie in what holds nothing
    return thing.kind === 'shape' && thing.parent === table.id && !was.container
      ? [outside(thing)]
      : [thing];
  });
  return { ...page, things };
}
