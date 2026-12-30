/** What the keys and the buttons do with the text of one block of Markdown. */

/** A text in a field, and what is chosen in it. */
export type Field = { readonly text: string; readonly start: number; readonly end: number };
/** What Enter makes of a block: another text in it, or two blocks. Nothing where the field does what it always does. */
export type Entered = { field: Field } | { parts: readonly [string, string] };

const at = (text: string, caret: number): Field => ({ text, start: caret, end: caret });
/** The place of the line that the caret is in. */
function lineAt({ text, start }: Field): { from: number; to: number; line: string } {
  const from = text.lastIndexOf('\n', start - 1) + 1;
  const end = text.indexOf('\n', start);
  const to = end === -1 ? text.length : end;
  return { from, to, line: text.slice(from, to) };
}

const FENCE = /^ {0,3}(?<fence>`{3,}|~{3,})[^`\n]*$/u;
/** Where a line is only a line: code, a table, HTML, components, and what stands at the head of the file. */
const isLiteral = (text: string): boolean =>
  /^(?: {0,3}(?:`{3}|~{3}|[<{|]|\$\$)| {4}|---\n|(?:import|export)[ \t].*["'(={])/u.test(text);
/** How large the letters of a block are: those of a heading, or of code. */
export const levelOf = (text: string): string =>
  isLiteral(text) ? 'code' : String(/^ {0,3}(?<signs>#{1,3})[ \t]/u.exec(text)?.[1]?.length ?? '');
const MARK =
  /^(?<indent>\s*)(?<mark>[-*+]|\d{1,9}[.)]|>)(?<space>[ \t]+|$)(?<box>\[[ xX]\][ \t]+)?(?<said>.*)$/u;

const nextMark = (mark: string): string => {
  const count = Number.parseInt(mark, 10);
  return Number.isNaN(count) ? mark : `${String(count + 1)}${mark.slice(-1)}`;
};

export function entered(field: Field): Entered | undefined {
  const { text, start, end } = field;
  const [before, after] = [text.slice(0, start), text.slice(end)];
  const fence = FENCE.exec(text)?.groups?.['fence'];
  if (fence !== undefined && after === '')
    return { field: at(`${text}\n\n${fence}`, text.length + 1) };
  if (isLiteral(text)) return undefined;
  const { from, to, line } = lineAt(field);
  const { indent = '', mark, space = ' ', box, said = '' } = MARK.exec(line)?.groups ?? {};
  if (mark === undefined || start < from + indent.length + mark.length)
    return { parts: [before.trimEnd(), after.trimStart()] };
  // An item with nothing in it ends the list
  if (said === '') {
    const rest = [text.slice(0, Math.max(0, from - 1)), text.slice(to + 1)] as const;
    return { parts: rest };
  }
  const begun = `\n${indent}${nextMark(mark)}${space === '' ? ' ' : space}${box === undefined ? '' : '[ ] '}`;
  return { field: at(before + begun + after, before.length + begun.length) };
}

/** An item of a list one level further in, or out. Nothing for any other line. */
export function indented(field: Field, by: 1 | -1): Field | undefined {
  const { text, start, end } = field;
  const { from, line } = lineAt(field);
  const { indent = '', mark = '' } = MARK.exec(line)?.groups ?? {};
  if (mark === '' || mark === '>' || isLiteral(text)) return undefined;
  const step = mark.length + 1;
  const width = by === 1 ? step : -Math.min(step, indent.length);
  const now = by === 1 ? ' '.repeat(step) + line : line.slice(-width);
  return {
    text: text.slice(0, from) + now + text.slice(from + line.length),
    start: Math.max(from, start + width),
    end: Math.max(from, end + width),
  };
}

/** So many letters that are marks stand there. */
const run = (part: string, isEnd: boolean): number =>
  (isEnd ? /[*~`]*$/u : /^[*~`]*/u).exec(part)?.[0].length ?? 0;
/** What is chosen between two marks, or without them when they were there. */
export function marked({ text, start, end }: Field, mark: string): Field {
  const size = mark.length;
  const [before, said, after] = [text.slice(0, start), text.slice(start, end), text.slice(end)];
  // `*` is a part of `**`: only marks of just that length are ours
  const isOwn = (count: number): boolean => count === size || count === 3;
  const isOn =
    before.endsWith(mark) &&
    after.startsWith(mark) &&
    isOwn(run(before, true)) &&
    isOwn(run(after, false));
  return isOn
    ? {
        text: before.slice(0, -size) + said + after.slice(size),
        start: start - size,
        end: end - size,
      }
    : { text: before + mark + said + mark + after, start: start + size, end: end + size };
}
/** A link on what is chosen, with the place for its address chosen then. */
export function linked({ text, start, end }: Field): Field {
  const said = text.slice(start, end);
  const isAddress = /^https?:\/\/\S+$/u.test(said);
  const [shown, address] = isAddress ? ['', said] : [said, 'https://'];
  const now = `${text.slice(0, start)}[${shown}](${address})${text.slice(end)}`;
  const from = isAddress ? start + 1 : start + shown.length + 3;
  return { text: now, start: from, end: isAddress ? from : from + address.length };
}

export const BLOCK_KINDS = [
  'text',
  'heading1',
  'heading2',
  'heading3',
  'bullets',
  'numbers',
  'checks',
  'quote',
] as const;
export type BlockKind = (typeof BLOCK_KINDS)[number];
const BEFORE: Readonly<Record<BlockKind, (i: number) => string>> = {
  text: () => '',
  heading1: () => '# ',
  heading2: () => '## ',
  heading3: () => '### ',
  bullets: () => '- ',
  numbers: (i) => `${String(i + 1)}. `,
  checks: () => '- [ ] ',
  quote: () => '> ',
};
const OLD = /^\s*(?:#{1,6}[ \t]+|(?:[-*+]|\d{1,9}[.)])[ \t]+(?:\[[ xX]\][ \t]+)?|>[ \t]?)/u;
/** The block as one of another kind. The marks of the kind that it was go. */
export function turnedInto(field: Field, kind: BlockKind): Field {
  const { text, end } = field;
  if (isLiteral(text)) return field;
  const lines = text.split('\n').map((line) => line.replace(OLD, ''));
  const now = kind.startsWith('heading')
    ? `${BEFORE[kind](0)}${lines.join(' ')}`
    : lines.map((line, i) => (line === '' && i > 0 ? line : BEFORE[kind](i) + line)).join('\n');
  // The caret stays before the same words
  return at(now, Math.max(0, now.length - (text.length - end)));
}

/** Enough of a block to know it by. */
export const shortened = (text: string): string => {
  const [line = ''] = text.replace(/^[\s#>*+-]+/u, '').split('\n');
  return line.length > 30 ? `${line.slice(0, 30)}…` : line;
};

const BOX = /^((?:[ \t]|>)*(?:[-*+]|\d{1,9}[.)])[ \t]+\[)([ xX])(?=\][ \t])/gmu;
/** The block with one of its boxes ticked, or no longer. */
export function ticked(text: string, box: number): string {
  let count = -1;
  return text.replaceAll(BOX, (whole, before: string, sign: string) => {
    count += 1;
    return count === box ? `${before}${sign === ' ' ? 'x' : ' '}` : whole;
  });
}

/**
 * The place in the text as it is written for one in the text as it is read: every letter that is read is found again,
 * one after the other, and the marks between them are passed.
 */
export function placeIn(text: string, read: string): number {
  // oxlint-disable-next-line typescript/no-misused-spread -- a letter of several parts is found part by part
  return [...read].reduce((place, letter) => {
    if (letter.trim() === '') return place;
    const found = text.indexOf(letter, place);
    return found === -1 ? place : found + letter.length;
  }, 0);
}
