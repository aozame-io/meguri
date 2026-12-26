/** Reads the mind maps of Mermaid: one thing in each line, in what the line above that begins further left says. */
import type { DiagramError } from '../file/error';
import { bare, cannotRead, lineAt } from './lines';
import { labelOf } from './words';

/** The brackets around a text, and the form that they tell. The longer ones first. */
export const MIND_SIGNS: readonly (readonly [open: string, close: string, shape: string])[] = [
  ['((', '))', 'circle'],
  ['))', '((', 'cloud'],
  ['{{', '}}', 'hexagon'],
  ['(', ')', 'roundedRectangle'],
  [')', '(', 'cloud'],
  ['[', ']', 'rectangle'],
];
/** One without brackets. */
export const PLAIN = 'roundedRectangle';

export type Idea = {
  /** What no other one in the text is called. */
  readonly key: string;
  /** All between the one before it, or the beginning, and itself: the end of the line, comments and spaces. */
  readonly gap: string;
  /** As somebody wrote it. */
  readonly raw: string;
  /** Lines below it that say more about it: its picture and its classes. */
  readonly more: string;
  readonly name: string;
  /** The brackets, where it has any. */
  readonly sign: string | undefined;
  readonly body: string;
  readonly label: string;
  readonly shape: string;
  /** The number of the one that it comes from. Only the first has none. */
  readonly parent: number | undefined;
};
export type Ideas = {
  readonly head: string;
  readonly ideas: readonly Idea[];
  readonly rest: string;
};

const escaped = (sign: string): string => sign.replaceAll(/[()[\]{}]/gu, String.raw`\$&`);
const BRACKETED = MIND_SIGNS.map(
  ([open, close]) =>
    `${escaped(open)}(?:\\s*"[^"]*"\\s*|[^()\\[\\]{}"][^()\\[\\]{}]*)${escaped(close)}`,
).join('|');
/** One with brackets can go on over several lines. */
const STATEMENT = new RegExp(
  `(?<=^[^\\S\\n]*)(?:(?<name>[^\\s()\\[{}][^()\\[{}\\n]*)?(?<dress>${BRACKETED})(?=[^\\S\\n]*$)|\\S[^\\n]*)`,
  'gmu',
);
const HEADER = /^\s*mindmap(?![^\s])/u;
/** Says more about the one above it. */
const MORE = /^:::?/u;

/** Throws a `DiagramError` with the line that cannot be read. */
export function readIdeas(text: string): Ideas {
  const clean = bare(text);
  const begin = HEADER.exec(clean)?.[0].length ?? 0;
  const ideas: (Idea & { indent: number })[] = [];
  const counts = new Map<string, number>();
  let at = begin;
  [...clean.slice(begin).matchAll(STATEMENT)].forEach(({ index, 0: whole, groups = {} }) => {
    const start = begin + index;
    const raw = text.slice(start, start + whole.trimEnd().length);
    const end = start + raw.length;
    const last = ideas.at(-1);
    const wrong = (): DiagramError => cannotRead(lineAt(clean, start), raw);
    if (MORE.test(raw)) {
      if (last === undefined) throw wrong();
      ideas[ideas.length - 1] = { ...last, more: last.more + text.slice(at, end) };
      at = end;
      return;
    }
    const { name = '', dress } = groups;
    if (dress === undefined && /[()[{}]/u.test(raw)) throw wrong();
    const [open, close = '', shape = PLAIN] =
      MIND_SIGNS.find(([sign]) => dress?.startsWith(sign) === true) ?? [];
    const body = dress?.slice(open?.length ?? 0, dress.length - close.length) ?? raw;
    // Quotes around a text without brackets are a part of it
    const label = labelOf(dress === undefined ? `"${raw}"` : body);
    const indent = start - clean.lastIndexOf('\n', start - 1) - 1;
    const parent = ideas.findLastIndex((one) => one.indent < indent);
    if (parent === -1 && ideas.length > 0) throw wrong();
    const base = name.trim() === '' ? label : name.trim();
    const count = (counts.get(base) ?? 0) + 1;
    counts.set(base, count);
    ideas.push({
      key: count === 1 ? base : `${base}\n${String(count)}`,
      gap: text.slice(at, start),
      raw,
      more: '',
      name: name.trimEnd(),
      sign: open,
      body,
      label,
      shape,
      parent: parent === -1 ? undefined : parent,
      indent,
    });
    at = end;
  });
  return { head: text.slice(0, begin), ideas, rest: text.slice(at) };
}
