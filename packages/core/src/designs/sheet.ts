/** Tables of a document in Markdown. */
import type { DesignTitles, Way } from './speech';

export const cell = (text: string): string => text.replaceAll(/[\\|*`<[\]]/gu, String.raw`\$&`);
const row = (cells: readonly string[]): string => `| ${cells.join(' | ')} |`;
export const tableOf = (head: readonly string[], rows: readonly (readonly string[])[]): string =>
  [row(head), row(head.map(() => '---')), ...rows.map((one) => row(one.map(cell)))].join('\n');

/** What is read and how. `notes` says of each what is wrong with it. */
export const waysTable = (
  ways: readonly Way[],
  { read, item, by, way, keys, notes }: DesignTitles,
  notesOf: (read: string) => string,
): string =>
  tableOf(
    [read, item, by, way, keys, notes],
    ways.map((one) => [
      one.name,
      one.of,
      one.by,
      [one.place, one.label].filter((part) => part !== '').join(': '),
      one.keys,
      notesOf(one.id),
    ]),
  );
