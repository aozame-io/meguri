/** The statements of a Mermaid text with one in each line, under the names that things have now. */
import type { Grammar, Parts, Statement } from './lineGrammar';
import type { TextLine } from './lineText';
import type { Renames } from './renames';
import type { Saying } from './saying';

export type Entry = TextLine & {
  readonly statement: Statement;
  /** The group that it stands in, of those that are still there. */
  readonly group: string | undefined;
  /** The same, or the part of it. */
  readonly part: string | undefined;
  /** Of a line of the drawing, also of that to a note: its number. */
  readonly line: string | undefined;
  /** Of a note: its name. */
  readonly note: string | undefined;
  /** Of the end of a group: which one. */
  readonly ends: string | undefined;
  /** Of the end of a group or of a part of it: the group, and the part that ends here. */
  readonly inside: string | undefined;
  readonly last: string | undefined;
};
export const partsOf = ({ found }: Statement): Parts => found?.groups ?? {};

function underNames(
  said: string,
  { names = [], found }: Statement,
  grammar: Grammar,
  renames: Renames,
): string {
  const pairs = names.flatMap((name) => {
    const span = found?.indices?.groups?.[name];
    return span === undefined ? [] : [span];
  });
  // From the last to the first, so that the others stay where they are
  return pairs
    .toSorted((a, b) => b[0] - a[0])
    .reduce((text, [start, end]) => {
      const next = renames.get(grammar.idOf(text.slice(start, end)));
      return next === undefined
        ? text
        : `${text.slice(0, start)}${grammar.token(next)}${text.slice(end)}`;
    }, said);
}

export function entriesOf(
  lines: readonly TextLine[],
  grammar: Grammar,
  renames: Renames,
  now: Saying,
): Entry[] {
  /** The shape whose rows are being told, by its old name and by its new one. */
  let [tableBefore, table]: (string | undefined)[] = [undefined, undefined];
  let [count, notes] = [0, 0];
  const open: string[] = [];
  const parts = new Map<string, number>();
  return lines.map((line) => {
    const old = grammar.read(line.said, tableBefore);
    if (old.opens === true) tableBefore = old.id;
    else if (old.kind === 'end') tableBefore = undefined;
    const said = renames.size === 0 ? line.said : underNames(line.said, old, grammar, renames);
    const statement = grammar.read(said, table);
    const ended = statement.kind === 'end' ? table : undefined;
    if (statement.opens === true) table = statement.id;
    else if (ended !== undefined) table = undefined;
    const ends = statement.kind === 'end' && ended === undefined ? open.pop() : undefined;
    const group = open.findLast((id) => now.groups.has(id));
    const number = parts.get(group ?? '') ?? 0;
    const inside = ends ?? (statement.kind === 'part' ? open.at(-1) : undefined);
    const last = parts.get(inside ?? '') ?? 0;
    if (statement.kind === 'part') parts.set(inside ?? '', last + 1);
    if (statement.kind === 'open') open.push(statement.id ?? '');
    const isLine =
      statement.kind === 'edge' || (statement.kind === 'note' && statement.id !== undefined);
    if (isLine) count += 1;
    if (statement.kind === 'note') notes += 1;
    return {
      gap: line.gap,
      raw: said === line.said ? line.raw : said,
      said,
      // The end of a table is a part of it
      statement: ended === undefined ? statement : { ...statement, id: ended },
      group,
      part: number === 0 ? group : `${group ?? ''} ${String(number)}`,
      line: isLine ? String(count - 1) : undefined,
      note: statement.kind === 'note' ? `note ${String(notes)}` : undefined,
      ends,
      inside,
      last: last === 0 ? inside : `${inside ?? ''} ${String(last)}`,
    };
  });
}
