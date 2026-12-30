/** The tables of a database as a document to read, in Markdown. */
import { NO_THING, type ThingId } from '../brands';
import { has, type Column, type Database } from './tables';

/** What the columns of the document are called, and what stands in them. */
export type SheetTitles = Readonly<
  Record<'column' | 'type' | 'key' | 'needed' | 'standard' | 'refersTo' | 'note' | 'yes', string>
>;
const OWN = /[\\`*{}[\]<>|~]|&(?=#?\w+;)|(?<![\p{L}\p{N}])_|_(?![\p{L}\p{N}])/gu;
/** Words as they are, on one line: nothing in them is read as a sign of Markdown or MDX. */
export const plainly = (text = ''): string =>
  text
    .replaceAll(/\s+/gu, ' ')
    .trim()
    .replaceAll(OWN, String.raw`\$&`);
const row = (cells: readonly string[]): string => `| ${cells.join(' | ')} |`;
/** `cells` are words of Markdown already. */
export const gridOf = (head: readonly string[], rows: readonly (readonly string[])[]): string =>
  [row(head), row(head.map(() => '---')), ...rows.map(row)].join('\n');

/** The tables with their headings, each by itself. */
export function sheetsOf(
  { tables, references }: Database,
  titles: SheetTitles,
  level = '##',
): readonly { readonly id: ThingId; readonly text: string }[] {
  const names = new Map(
    tables.flatMap(({ name, columns }) =>
      columns.map((column) => [column.id, `${name}.${column.name}`]),
    ),
  );
  const targetsOf = ({ id }: Column): string =>
    references
      .flatMap(({ columns, targets }) =>
        columns.flatMap((own, i) => (own === id ? [names.get(targets[i] ?? NO_THING) ?? ''] : [])),
      )
      .join(', ');
  const line = (column: Column): string[] =>
    [
      column.name,
      column.type,
      column.keys.filter((key) => key !== 'NN').join(', '),
      has(column, 'NN') || has(column, 'PK') ? titles.yes : '',
      column.standard,
      targetsOf(column),
      column.note,
    ].map((text) => plainly(text));
  const { column, type, key, needed, standard, refersTo, note } = titles;
  const head = [column, type, key, needed, standard, refersTo, note];
  return tables.map((table) => ({
    id: table.id,
    text: [
      `${level} ${plainly(table.name)}`,
      ...(table.note === undefined ? [] : [plainly(table.note)]),
      gridOf(head, table.columns.map(line)),
    ].join('\n\n'),
  }));
}
