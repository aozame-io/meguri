/** Changes of the tables that wait for a press before the database has them. */
import { databaseOf, type Diagram } from 'meguri/preact';

import { kindsFor, kindOf } from './design';
import type { Rows } from './store';
import { tablesOf, type Field, type Table } from './tables';
import { say } from './words';

/** Whether both mean the same tables. Where they stand in the drawing is no matter of the database. */
export const isSameDatabase = (one: Diagram, other: Diagram): boolean =>
  JSON.stringify(databaseOf(one)) === JSON.stringify(databaseOf(other));

/** The draft with what was made or taken away beside it, such as a table that a board asked for. */
export function carried(draft: Diagram, before: Diagram, after: Diagram): Diagram {
  const [was, is] = [before, after].map(({ pages }) => pages.flatMap(({ things }) => things));
  const [known, left] = [was, is].map((things) => new Set(things?.map(({ id }) => id)));
  const fresh = is?.filter(({ id }) => known?.has(id) !== true) ?? [];
  return {
    ...draft,
    pages: draft.pages.map((page, i) => {
      const own = page.things.filter(({ id }) => known?.has(id) !== true || left?.has(id) === true);
      return { ...page, things: i === 0 ? [...own, ...fresh] : own };
    }),
  };
}

export type Change = {
  readonly kind: 'added' | 'gone' | 'other';
  readonly text: string;
};
/** What a field is, for the comparison: also what only the ER diagram shows of it. */
function facetsOf(database: Diagram, id: string): string {
  const { tables, references } = databaseOf(database);
  const column = tables.flatMap(({ columns }) => columns).find((one) => one.id === id);
  const reference = references.find(({ columns }) => columns.includes(id));
  const extra = column?.keys.filter((key) => key.startsWith('IX') || key === 'PK');
  return JSON.stringify([column?.name, column?.type, column?.standard, extra, reference?.onDelete]);
}

/** All that an apply changes, table by table, in words. What takes data away says how much. */
export function changesIn(before: Diagram, after: Diagram, rows: Rows = {}): Change[] {
  const [old, next] = [tablesOf(before), tablesOf(after)];
  const kinds = kindsFor(next);
  const named = (field: Field): string => kinds.find(({ id }) => id === kindOf(field))?.title ?? '';
  const fieldChanges = (table: Table, was: Field, is: Field): Change[] => {
    const name = say(`${table.title}: ${was.title}`, `「${table.title}」の「${was.title}」`);
    const told = [
      was.title === is.title
        ? undefined
        : say(`is now called “${is.title}”`, `の名前が「${is.title}」に変わります`),
      kindOf(was) === kindOf(is)
        ? undefined
        : say(
            `becomes ${named(is)} instead of ${named(was)}`,
            `の種類が「${named(was)}」から「${named(is)}」に変わります`,
          ),
      was.isRequired === is.isRequired
        ? undefined
        : is.isRequired
          ? say('has to be filled in', 'が必須になります')
          : say('may be left empty', 'が必須ではなくなります'),
      was.isUnique === is.isUnique
        ? undefined
        : is.isUnique
          ? say('takes each value only once', 'に同じ値を入れられなくなります')
          : say('takes the same value again', 'に同じ値を入れられるようになります'),
    ].filter((one) => one !== undefined);
    if (told.length === 0 && facetsOf(before, was.id) !== facetsOf(after, is.id))
      told.push(
        say(
          'gets other details (name in the DB, default …)',
          'の細かい設定（DB での名前、初期値など）が変わります',
        ),
      );
    return told.map((text) => ({
      kind: 'other',
      text: say(`${name} ${text}.`, `${name}${text}。`),
    }));
  };
  const gone = old.flatMap((table): Change[] => {
    const now = next.find(({ id }) => id === table.id);
    const all = rows[table.id] ?? [];
    if (now === undefined)
      return [
        {
          kind: 'gone',
          text: say(
            `The table “${table.title}” is deleted, with ${String(all.length)} rows.`,
            `テーブル「${table.title}」が、データ ${String(all.length)} 件と一緒に消えます。`,
          ),
        },
      ];
    const renamed: Change[] =
      now.title === table.title
        ? []
        : [
            {
              kind: 'other',
              text: say(
                `The table “${table.title}” is now called “${now.title}”.`,
                `テーブル「${table.title}」の名前が「${now.title}」に変わります。`,
              ),
            },
          ];
    const fields = table.fields.flatMap((field): Change[] => {
      const own = now.fields.find(({ id }) => id === field.id);
      if (own !== undefined) return fieldChanges(table, field, own);
      const filled = all.filter(({ values }) => (values[field.id] ?? '') !== '').length;
      return [
        {
          kind: 'gone',
          text: say(
            `${table.title}: ${field.title} is deleted, filled in ${String(filled)} times.`,
            `「${table.title}」の「${field.title}」が、入力済みの ${String(filled)} 件と一緒に消えます。`,
          ),
        },
      ];
    });
    return [...renamed, ...fields];
  });
  const added = next.flatMap((table): Change[] => {
    const was = old.find(({ id }) => id === table.id);
    const fresh = table.fields.filter(
      ({ id }) => was?.fields.some((one) => one.id === id) !== true,
    );
    if (was === undefined)
      return [
        {
          kind: 'added',
          text: say(
            `The table “${table.title}” is new, with: ${fresh.map(({ title }) => title).join(', ')}.`,
            `テーブル「${table.title}」が増えます（${fresh.map(({ title }) => title).join('、')}）。`,
          ),
        },
      ];
    return fresh.map((field) => ({
      kind: 'added',
      text: say(
        `${table.title}: ${field.title} is new (${named(field)}).`,
        `「${table.title}」に「${field.title}」（${named(field)}）が増えます。`,
      ),
    }));
  });
  return [...gone, ...added];
}
