/** A text of Markdown in blocks: a heading, a paragraph, a list. Together they are the text again, to the letter. */
import type { Token } from 'marked';

export type Block = {
  /** As it is written, without the empty lines after it. */
  readonly text: string;
  /** The end of its last line, and the empty lines after it. */
  readonly gap: string;
  /** What was read. Missing for one that was only just written. */
  readonly token?: Token;
};
export type Blocks = {
  /** The empty lines before the first one. */
  readonly lead: string;
  readonly all: readonly Block[];
};

export type Lexer = (text: string) => readonly Token[];

/** A field knows only one end of a line, and so does what reads the text. */
export const withPlainEnds = (text: string): string => text.replaceAll(/\r\n?/gu, '\n');

/** The settings at the head of a file are no words of its text. */
const HEAD = /^\uFEFF?---\n[\s\S]*?\n---[^\S\n]*(?=\n|$)/u;
/** Reads a text, with the settings at its head as a block of code. */
export const lexerOf =
  (read: Lexer): Lexer =>
  (text) => {
    const source = withPlainEnds(text);
    const [head] = HEAD.exec(source) ?? [];
    if (head === undefined) return read(source);
    const rest = read(source.slice(head.length));
    return [{ type: 'code', raw: head, text: head.replace('\uFEFF', '') }, ...rest];
  };

const EMPTY = /\s*$/u;
export function blocksOf(source: string, read: Lexer): Blocks {
  const tokens = read(source);
  // It would write back something else
  if (tokens.map(({ raw }) => raw).join('') !== source) {
    const text = source.replace(EMPTY, '');
    const token = { type: 'code', raw: text, text } as const;
    return text === ''
      ? { lead: source, all: [] }
      : { lead: '', all: [{ text, gap: source.slice(text.length), token }] };
  }
  return tokens.reduce<Blocks>(
    ({ lead, all }, token) => {
      const text = token.raw.replace(EMPTY, '');
      const gap = token.raw.slice(text.length);
      if (text !== '') return { lead, all: [...all, { text, gap, token }] };
      const last = all.at(-1);
      return last === undefined
        ? { lead: lead + gap, all }
        : { lead, all: [...all.slice(0, -1), { ...last, gap: last.gap + gap }] };
    },
    { lead: '', all: [] },
  );
}

/** The text again. A block with nothing in it leaves no empty lines behind. */
export function sourceOf({ lead, all }: Blocks): string {
  const said = all.filter(({ text }) => text.trim() !== '');
  const end = all.at(-1);
  // How the file ends stays, whatever comes to be the last
  const body = said.map(({ text, gap }, i) =>
    i === said.length - 1 && end !== undefined ? text + end.gap : text + gap,
  );
  return lead + body.join('');
}

const parted = (gap: string): string => (/\n[^\S\n]*\n/u.test(gap) ? gap : '\n\n');
/** Another text in a block. Where there was none, it is set apart from its neighbours. */
export function written({ lead, all }: Blocks, at: number, text: string): Blocks {
  const old = all[at];
  if (old === undefined || old.text === text) return { lead, all };
  const isNew = old.text === '';
  return {
    lead,
    all: all.map((block, i) => {
      if (i === at) {
        const isLast = i === all.length - 1;
        return { text, gap: isNew && !isLast ? parted(old.gap) : old.gap };
      }
      return isNew && i === at - 1 ? { ...block, gap: parted(block.gap) } : block;
    }),
  };
}
/** Two blocks instead of the one: what is before the caret, and what is after it. */
export function split(
  { lead, all }: Blocks,
  at: number,
  [before, after]: readonly [string, string],
): Blocks {
  const { gap = '\n' } = all[at] ?? {};
  const first = { text: before, gap: after === '' ? gap : '\n\n' };
  return { lead, all: all.toSpliced(at, 1, first, { text: after, gap }) };
}
/** With another one after that at this place, or before the first one for -1. One with nothing in it changes nothing yet. */
export function added({ lead, all }: Blocks, after: number, text = ''): Blocks {
  const old = all[after];
  const isLast = after === all.length - 1;
  const gap = isLast ? (old?.gap ?? '\n') : '\n\n';
  const more = { lead, all: all.toSpliced(after + 1, 0, { text: '', gap }) };
  return written(more, after + 1, text);
}
/** The block joined to the one before it, and where they meet. */
export function joined(blocks: Blocks, at: number): { blocks: Blocks; caret: number } | undefined {
  const [before, own] = [blocks.all[at - 1], blocks.all[at]];
  if (before === undefined || own === undefined) return undefined;
  const { lead, all } = blocks;
  const one = { text: before.text + own.text, gap: own.gap };
  return { blocks: { lead, all: all.toSpliced(at - 1, 2, one) }, caret: before.text.length };
}
