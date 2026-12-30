/** Reads a table with commas: a row for each thing, and the names of the columns in the first one. */

export type Row = {
  /** The line in the file, from 1. */
  readonly line: number;
  /** What stands in a column. Empty where the table has no such column. */
  readonly at: (column: string) => string;
};

/** A cell, with quotes around it where there are commas or line breaks in it, and what comes after it. */
const CELL = /(?:"(?<quoted>(?:[^"]|"")*)"[^,\n]*|(?<plain>[^,\n]*))(?<end>,|\n|$)/gu;
const linesIn = (text: string): number => text.match(/\n/gu)?.length ?? 0;

type Line = { readonly line: number; readonly cells: readonly string[] };
export function rowsOf(source: string): readonly Row[] {
  const text = source.replace(/^\uFEFF/u, '').replaceAll(/\r\n?/gu, '\n');
  const lines: Line[] = [];
  let [cells, line, next]: [string[], number, number] = [[], 1, 1];
  [...text.matchAll(CELL)].forEach(({ 0: whole, groups }) => {
    const { quoted, plain = '', end } = groups ?? {};
    cells.push((quoted?.replaceAll('""', '"') ?? plain).trim());
    next += linesIn(whole);
    if (end === ',') return;
    lines.push({ line, cells });
    [cells, line] = [[], next];
  });
  const [head, ...rest] = lines.filter((one) => one.cells.some((cell) => cell !== ''));
  const places = new Map(head?.cells.map((name, i) => [name, i]));
  return rest.map((one) => ({
    line: one.line,
    at: (column) => one.cells[places.get(column) ?? -1] ?? '',
  }));
}

const cellText = (text: string): string =>
  /[",\n]/u.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
/** A table as a file. Excel only takes it for UTF-8 with the sign at its beginning. */
export function tableText(rows: readonly (readonly string[])[]): string {
  return `\uFEFF${rows.map((row) => `${row.map(cellText).join(',')}\n`).join('')}`;
}
