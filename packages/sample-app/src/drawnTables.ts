/** The ER diagram in the words of the app. The drawing that is kept has those of a database, such as `NN  spent_on: date`. */
import type { Diagram, Page, Shape, Thing } from 'meguri/preact';

import { kindOf, kindsFor } from './design';
import { tablesOf, type Table } from './tables';
import { say } from './words';

const REQUIRED = say('required', '必須');
/** What stands in the rows, by their ids, and in the titles of the tables. */
function wordsOf(tables: readonly Table[]): Map<string, string> {
  const kinds = new Map(kindsFor(tables).map(({ id, title }) => [id, title]));
  const lines = tables.flatMap(({ id: table, title: name, fields }) => [
    [table, name] as const,
    ...fields.map((field) => {
      const kind = field.isNumbered
        ? say('number of the row', '自動の番号')
        : kinds.get(kindOf(field));
      const isMust = field.isRequired && !field.isNumbered;
      return [field.id, `${field.title}: ${kind ?? ''}${isMust ? ` *${REQUIRED}` : ''}`] as const;
    }),
  ]);
  return new Map(lines);
}

const SIGN = 14;
/** Room for the text, where a letter of Japanese is twice as wide as one of English. */
const widthOf = (text: string): number =>
  24 + (text.length + text.replaceAll(/[ -ÿ]/gu, '').length) * (SIGN / 2);

/** What each drawing was shown as last: the canvas goes on with its own one, and what can be undone there stays. */
const shownAs = new WeakMap<Diagram, Diagram>();

export function shownOf(database: Diagram): Diagram {
  const known = shownAs.get(database);
  if (known !== undefined) return known;
  const tables = tablesOf(database);
  const words = wordsOf(tables);
  const widths = new Map(
    tables.flatMap(({ id, fields }) => {
      const own = [id, ...fields.map((field) => field.id)];
      const width = Math.max(140, ...own.map((one) => widthOf(words.get(one) ?? '')));
      return own.map((one) => [one, width] as const);
    }),
  );
  const told = (thing: Thing): Thing => {
    const text = words.get(thing.id);
    if (thing.kind !== 'shape' || text === undefined) return thing;
    const { width = thing.box.width } = { width: widths.get(thing.id) };
    return { ...thing, text: [{ text }], box: { ...thing.box, width } };
  };
  const shown = {
    ...database,
    pages: database.pages.map((page): Page => ({ ...page, things: page.things.map(told) })),
  };
  shownAs.set(database, shown);
  return shown;
}

/** One of the kept drawing at the place that it has in the shown one. */
function placed(thing: Thing, at: Thing | undefined): Thing {
  if (thing.kind === 'shape' && at?.kind === 'shape') {
    const { x, y } = at.box;
    const isThere = thing.box.x === x && thing.box.y === y;
    return isThere ? thing : ({ ...thing, box: { ...thing.box, x, y } } satisfies Shape);
  }
  // Nobody writes on a line there, so all of it is its place
  return thing.kind === 'line' && at?.kind === 'line' ? at : thing;
}
export function placedAs(database: Diagram, shown: Diagram): Diagram {
  const things = new Map(shown.pages.flatMap((page) => page.things.map((one) => [one.id, one])));
  const next = {
    ...database,
    pages: database.pages.map((page): Page => ({
      ...page,
      things: page.things.map((thing) => placed(thing, things.get(thing.id))),
    })),
  };
  shownAs.set(next, shown);
  return next;
}
