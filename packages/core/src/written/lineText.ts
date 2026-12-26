/** The lines of a Mermaid text that has one statement in each, with all that stands between them. */
import { bare, LAST } from './lines';

export type TextLine = {
  /** What stands before it: the end of the line above, comments, and the spaces that it begins with. */
  readonly gap: string;
  /** As somebody wrote it. */
  readonly raw: string;
  /** With one space at a time, as it is read. */
  readonly said: string;
};
export type LineText = {
  /** All up to the end of the line that says which kind of diagram it is. */
  readonly head: string;
  readonly lines: readonly TextLine[];
  readonly rest: string;
};

/** `clean` is the text with spaces for what is not read, and `whole` finds statements over several lines. */
export function parseLines(text: string, clean = bare(text), whole?: RegExp): LineText {
  const several = whole === undefined ? [] : [...clean.matchAll(whole)];
  const spans: [number, number][] = [];
  [...clean.matchAll(/[^\n]+/gu)].forEach(({ index, 0: line }) => {
    if (line.trim() === '') return;
    const wide = several.find((one) => index >= one.index && index < one.index + one[0].length);
    if (wide !== undefined && wide.index !== index) return;
    const all = wide?.[0] ?? line;
    const start = index + all.length - all.trimStart().length;
    spans.push([start, start + all.trim().replace(LAST, '').trimEnd().length]);
  });
  const [, headEnd] = spans.shift() ?? [0, 0];
  let at = headEnd;
  const lines = spans.map(([start, end]) => {
    const gap = text.slice(at, start);
    at = end;
    return {
      gap,
      raw: text.slice(start, end),
      said: clean.slice(start, end).replaceAll(/[^\S\n]+/gu, ' '),
    };
  });
  return { head: text.slice(0, headEnd), lines, rest: text.slice(at) };
}
