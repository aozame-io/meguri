/** The lines of a text, and where each word of them stands. */
import type { DiagramError } from '../file/error';
import { bare, cannotRead, lineAt } from '../written/lines';
import type { Range, Statement } from './kind';

/** The statements with the things that they are about, where these were drawn after all was read. */
export const drawnAs = (
  says: readonly Statement[],
  ids: ReadonlyMap<string, string>,
): Statement[] =>
  says.map((one) => {
    const id = ids.get(one.id ?? '');
    return id === undefined ? one : { ...one, id };
  });

/** What is written in a line, without the spaces around it. */
export type TextLine = {
  readonly said: string;
  readonly at: Range;
  /** How many spaces stand before it. Nothing for what goes on in the line where the diagram begins. */
  readonly indent: number | undefined;
};
export type Lines = {
  /** How the diagram begins. */
  readonly head: TextLine;
  readonly lines: readonly TextLine[];
  readonly wrong: (line: TextLine) => DiagramError;
};

const blankOf = (text: string): string => text.replaceAll(/[^\n]/gu, ' ');
/** They change nothing in the drawing. */
const ASIDE =
  /^[^\S\n]*(?:accDescr\s*\{[^}]*(?:\}|$(?![\s\S]))|acc(?:Title|Descr)[^\S\n]*:[^\n]*)/gimu;
/** A comment behind something else, but not in quotes. */
const COMMENT = /(?<=^(?:[^"\n]|"[^"\n]*")*)[^\S\n]%%(?!\{)[^\n]*/gmu;

/** Where a block ends that begins at `from`, with those that are in it. */
export function closeOf(
  text: string,
  from: number,
  [open, close]: readonly [string, string],
): number | undefined {
  const [first = '', last] = [open.at(-1), close];
  let depth = 0;
  const signs = /"(?:[^"\\\n]|\\.)*"|[{}()[\]]/gu;
  // oxlint-disable-next-line no-restricted-syntax -- stops at the first end that closes all
  for (const { 0: sign, index } of text.slice(from).matchAll(signs)) {
    if (sign === first) depth += 1;
    if (sign === last) depth -= 1;
    if (sign === last && depth <= 0) return from + index + 1;
  }
  return undefined;
}

type Reading = {
  /** What begins with the first goes on until the second, also over several lines. */
  readonly block?: readonly [open: string, close: string];
};
/** `header` is how the text begins. What follows in its line is a line too. */
export function linesOf(text: string, header: RegExp, { block }: Reading = {}): Lines {
  const clean = bare(text).replaceAll(ASIDE, blankOf).replaceAll(COMMENT, blankOf);
  const start = clean.length - clean.trimStart().length;
  const [begin = ''] = header.exec(clean.slice(start)) ?? [];
  const lines: TextLine[] = [];
  let [from, end] = [start + begin.length, start + begin.length];
  clean
    .slice(end)
    .split('\n')
    .forEach((whole, i) => {
      const at = from;
      from += whole.length + 1;
      // A part of the block before it
      if (at < end) return;
      const said = whole.trim();
      if (said === '') return;
      const first = at + whole.length - whole.trimStart().length;
      end = first + said.length;
      const open = block === undefined ? -1 : said.indexOf(block[0]);
      // A text of Markdown can go on over several lines
      const marked = block === undefined ? -1 : said.lastIndexOf('"`');
      const shut = marked === -1 ? -1 : clean.indexOf('`"', first + marked + 2);
      if (shut >= end) {
        const rest = clean.indexOf('\n', shut);
        end = shut + clean.slice(shut, rest === -1 ? undefined : rest).trimEnd().length;
      }
      const close =
        block === undefined || open === -1 ? undefined : closeOf(clean, first + open, block);
      if (close !== undefined && close > end) {
        const rest = clean.indexOf('\n', close);
        end = close + clean.slice(close, rest === -1 ? undefined : rest).trimEnd().length;
      }
      const all = clean.slice(first, end);
      lines.push({ said: all, at: [first, end], indent: i === 0 ? undefined : first - at });
    });
  const wrong = (line: TextLine): DiagramError => cannotRead(lineAt(clean, line.at[0]), line.said);
  return {
    head: { said: begin, at: [start, start + begin.length], indent: undefined },
    lines,
    wrong,
  };
}

export type Found = {
  readonly words: Readonly<Record<string, string>>;
  /** Without the spaces around them. */
  readonly at: (name: string) => Range;
};
/** The named parts of a line, for a pattern with the sign `d`. */
export function foundIn({ said, at: [start] }: TextLine, pattern: RegExp): Found | undefined {
  const match = pattern.exec(said);
  if (match === null) return undefined;
  const places = match.indices?.groups ?? {};
  const words = Object.fromEntries(
    Object.entries(match.groups ?? {}).flatMap(([name, word]: [string, string | undefined]) =>
      word === undefined ? [] : [[name, word.trim()]],
    ),
  );
  return {
    words,
    at(name) {
      const [from, to] = places[name] ?? [said.length, said.length];
      const word = said.slice(from, to);
      const first = from + word.length - word.trimStart().length;
      return [start + first, start + first + word.trim().length];
    },
  };
}

/** The parts of a list, and where each stands. Commas in quotes are no ends. */
export function listIn(text: string, [from]: Range): { said: string; at: Range }[] {
  return [...text.matchAll(/(?:"[^"]*"|[^",])+/gu)].flatMap(({ 0: part, index }) => {
    const said = part.trim();
    const first = from + index + part.length - part.trimStart().length;
    return said === '' ? [] : [{ said, at: [first, first + said.length] }];
  });
}

/** Names for keys: the second one of the same name gets a number. */
export function counted(): (name: string) => string {
  const counts = new Map<string, number>();
  return (name) => {
    const count = (counts.get(name) ?? 0) + 1;
    counts.set(name, count);
    return count === 1 ? name : `${name}\n${String(count)}`;
  };
}
