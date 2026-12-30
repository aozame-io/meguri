/** `title Pets`, and names in quotes or brackets, as many kinds write them. */
import { quoted, spelledOpen } from '../written/saying';
import { labelOf } from '../written/words';
import type { Statement } from './kind';
import { foundIn, type TextLine } from './lines';

const TITLE = /^title(?:\s+(?<title>.*))?$/dsu;
export type Title = { readonly at: number; readonly label: string };
/** The statement of a title, when the line is one. */
export function titleIn(line: TextLine, says: Statement[]): Title | undefined {
  const found = foundIn(line, TITLE);
  if (found === undefined) return undefined;
  const label = labelOf(found.words['title'] ?? '');
  says.push({ at: line.at, words: { title: found.at('title') } });
  return { at: says.length - 1, label };
}
export const titleSaid = (label: string): string => spelledOpen(label, /(?!)/gu);

/** What stands in quotes with `\` before the signs that would end it. */
export const unquoted = (text: string): string =>
  /^["']/u.test(text)
    ? labelOf(`"${text.slice(1, -1).replaceAll(/\\(?<sign>.)/gu, '$<sign>')}"`)
    : labelOf(text);
/** `["Label"]`, or nothing where nobody wrote one. */
export const inBrackets = (label: string): string => `[${quoted(label)}]`;
/** `[Label]` or `["Label"]` without the brackets. */
export const outOfBrackets = (text: string): string => unquoted(text.slice(1, -1).trim());

/** Gives the statement the thing that shows it. */
export function shows(
  says: Statement[],
  at: number | undefined,
  id: string,
  parent?: string,
): void {
  const said = at === undefined ? undefined : says[at];
  if (at !== undefined && said !== undefined) says[at] = { ...said, id, parent };
}
