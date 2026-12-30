/** The tables of a database as a document to read, in Markdown. */
import { NO_THING } from '../brands';
import { has, type Column, type Database } from './tables';

/** What the columns of the document are called, and what stands in them. */
export type SheetTitles = Readonly<
  Record<'column' | 'type' | 'key' | 'needed' | 'standard' | 'refersTo' | 'note' | 'yes', string>
>;
const cell = (text = ''): string =>
  text
    .replaceAll(/\s+/gu, ' ')
    .trim()
    .replaceAll(/[\\|*`<[\]]/gu, String.raw`\$&`);
const row = (cells: readonly string[]): string => `| ${cells.join(' | ')} |`;

export function sheetOf({ tables, references }: Database, titles: SheetTitles): string {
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
  const line = (column: Column): string =>
    row(
      [
        column.name,
        column.type,
        column.keys.filter((key) => key !== 'NN').join(', '),
        has(column, 'NN') || has(column, 'PK') ? titles.yes : '',
        column.standard,
        targetsOf(column),
        column.note,
      ].map((text) => cell(text)),
    );
  const { column, type, key, needed, standard, refersTo, note } = titles;
  const head = [column, type, key, needed, standard, refersTo, note];
  return `${tables
    .map((table) =>
      [
        `## ${cell(table.name)}`,
        ...(table.note === undefined ? [] : [cell(table.note)]),
        [row(head), row(head.map(() => '---')), ...table.columns.map(line)].join('\n'),
      ].join('\n\n'),
    )
    .join('\n\n')}\n`;
}
