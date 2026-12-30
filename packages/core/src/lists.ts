/**
 * Lists in a text. A line of it can have a dot or a number before it, and stand further in than the others. Each of its
 * letters says so; what counts is the first one.
 */
import type { RichText, Run } from './model';
import { joined, sliced } from './runs';

export const LISTS = ['dot', 'number'] as const;
export type ListKind = (typeof LISTS)[number];
/** What a line is in a list. One that has a depth but is of no kind goes on below a point, without a sign of its own. */
export type LineLook = {
  readonly list?: ListKind | undefined;
  /** How many steps further in than a line that says nothing of it. */
  readonly depth?: number | undefined;
  /** Room above it, and below the last one, in pixels. */
  readonly above?: number | undefined;
  readonly below?: number | undefined;
};
const DEEPEST = 8;
/** How wide a step is, and the room between a sign and the text, in font sizes. */
export const STEP = 1.5;
export const SIGN_GAP = 0.4;

/** More room than that is never meant. */
const MOST_ROOM = 400;
const roomOf = ({ above = 0, below = 0 }: LineLook): LineLook => ({
  ...(above > 0 ? { above: Math.min(MOST_ROOM, above) } : {}),
  ...(below > 0 ? { below: Math.min(MOST_ROOM, below) } : {}),
});
const lookOf = ({ list, depth, ...room }: Run): LineLook => ({
  ...roomOf(room),
  ...(list === undefined ? {} : { list }),
  ...(depth === undefined || depth <= 0 ? {} : { depth: Math.min(DEEPEST, Math.round(depth)) }),
});
export const hasLists = (text: RichText): boolean =>
  text.some(({ list, depth }) => list !== undefined || depth !== undefined);
/** Whether a line says anything of itself: that it is in a list, or how much room is around it. */
export const saysLine = (look: LineLook): boolean =>
  isInList(look) || look.above !== undefined || look.below !== undefined;
export const hasLineLooks = (text: RichText): boolean => text.some(saysLine);

/** What each line is. An empty one at the end has no letter: it goes by the line break before it. */
export function lineLooks(text: RichText): LineLook[] {
  const looks: LineLook[] = [];
  let isStart = true;
  text.forEach((run) => {
    run.text.split('\n').forEach((part, i, { length }) => {
      const isEnded = i < length - 1;
      if (isStart && (part !== '' || isEnded)) looks.push(lookOf(run));
      isStart = isEnded || (isStart && part === '');
    });
  });
  const last = text.at(-1);
  if (last === undefined || last.text.endsWith('\n'))
    looks.push(last === undefined ? {} : lookOf(last));
  return looks;
}

const linesOf = (runs: RichText, { list, depth, above, below }: LineLook = {}): Run[] =>
  runs.flatMap((run) =>
    run.list === list && run.depth === depth && run.above === above && run.below === below
      ? [run]
      : [{ ...run, list, depth, above, below }],
  );
/** The text with that said of its lines, and nothing else. */
export function withLineLooks(text: RichText, looks: readonly LineLook[]): RichText {
  const plain = text.map((run) => run.text).join('');
  const lines = plain.split('\n');
  const isOpen = lines.length > 1 && lines.at(-1) === '' && lines.at(-2) !== '';
  let at = 0;
  const pieces = lines.flatMap((line, i) => {
    const [from, end] = [at, at + line.length];
    at = end + 1;
    const isBreakOfLast = isOpen && i === lines.length - 2;
    const inside = linesOf(sliced(text, from, end), looks[i]);
    const lineBreak = linesOf(sliced(text, end, at), looks[isBreakOfLast ? i + 1 : i]);
    return [inside, lineBreak];
  });
  return joined(pieces.flat());
}

/** Which line a place in the text is on. */
const lineAt = (text: string, at: number): number =>
  text.slice(0, at).replaceAll(/[^\n]/gu, '').length;
/** The numbers of the first and the last line that letters are chosen in. */
export const linesIn = (text: string, [from, to]: readonly [number, number]): [number, number] => [
  lineAt(text, from),
  lineAt(text, to),
];

/** What the lines are when something is written in place of some letters: new ones are as the line that they come from. */
export const splicedLooks = (
  looks: readonly LineLook[],
  before: string,
  span: readonly [number, number],
  added: string,
): LineLook[] => {
  const [first, last] = linesIn(before, span);
  const look = looks[first] ?? {};
  // Whole lines are gone: the one after them is what it was
  const isStart = (at: number): boolean => at === 0 || before[at - 1] === '\n';
  if (added === '' && span.every(isStart)) return [...looks.slice(0, first), ...looks.slice(last)];
  return [
    ...looks.slice(0, first + 1),
    ...added
      .split('\n')
      .slice(1)
      .map(() => look),
    ...looks.slice(last + 1),
  ];
};
/** The same where only the two texts are known, since the browser did the writing. */
export function carriedLooks(
  looks: readonly LineLook[],
  before: string,
  now: string,
): readonly LineLook[] {
  const most = Math.min(before.length, now.length);
  let start = 0;
  // oxlint-disable-next-line no-restricted-syntax -- stops at the first letter that differs, at each key
  while (start < most && before[start] === now[start]) start += 1;
  let end = 0;
  // oxlint-disable-next-line no-restricted-syntax -- stops at the last letter that differs, at each key
  while (end < most - start && before.at(-1 - end) === now.at(-1 - end)) end += 1;
  const span = [start, before.length - end] as const;
  return splicedLooks(looks, before, span, now.slice(start, now.length - end));
}

/** One of a kind, or of none when it was that already. */
export const listed = (look: LineLook, list: ListKind | undefined): LineLook => {
  const room = roomOf(look);
  if (list === undefined) return room;
  // One that went on below a point stands where the text of that begins
  const depth = (look.depth ?? 0) - (look.list === undefined ? 1 : 0);
  return depth > 0 ? { ...room, list, depth } : { ...room, list };
};
export const isInList = ({ list, depth }: LineLook): boolean =>
  list !== undefined || depth !== undefined;
export function deeper(look: LineLook, by: 1 | -1): LineLook {
  if (!isInList(look)) return look;
  const depth = Math.min(DEEPEST, Math.max(0, (look.depth ?? 0) + by));
  const { list } = look;
  return {
    ...roomOf(look),
    ...(list === undefined ? {} : { list }),
    ...(depth === 0 ? {} : { depth }),
  };
}
/** The whole text as a list, or as none. */
export const withList = (text: RichText, list: ListKind | undefined): RichText =>
  withLineLooks(
    text,
    lineLooks(text).map((look) => listed(look, list)),
  );
const BEGUN: Readonly<Record<string, ListKind>> = { '- ': 'dot', '* ': 'dot', '1. ': 'number' };
/** Whether what was typed at the start of a line, up to a place, begins a list: where the line starts, and what they are then. */
export function listBegun(
  text: string,
  looks: readonly LineLook[],
  caret: number,
): { readonly at: number; readonly looks: readonly LineLook[] } | undefined {
  const at = text.lastIndexOf('\n', caret - 1) + 1;
  const list = BEGUN[text.slice(at, caret)];
  const line = lineAt(text, at);
  if (list === undefined || isInList(looks[line] ?? {})) return undefined;
  return { at, looks: looks.map((look, i) => (i === line ? { list } : look)) };
}
/** The kind that all of these lines are of. */
export const kindOf = (looks: readonly LineLook[]): ListKind | undefined =>
  looks.every(({ list }) => list === looks[0]?.list) ? looks[0]?.list : undefined;

const DOTS = ['•', '◦', '▪'];
const LETTERS = 26;
/** `a`, `b`… `z`, `aa`. */
const lettered = (count: number): string =>
  count <= 0
    ? ''
    : lettered(Math.floor((count - 1) / LETTERS)) +
      String.fromCodePoint(97 + ((count - 1) % LETTERS));
const ROMAN = [
  [100, 'c'],
  [90, 'xc'],
  [50, 'l'],
  [40, 'xl'],
  [10, 'x'],
  [9, 'ix'],
  [5, 'v'],
  [4, 'iv'],
  [1, 'i'],
] as const;
const roman = (count: number): string => {
  const [value, sign] = ROMAN.find(([one]) => one <= count) ?? [0, ''];
  return value === 0 ? '' : sign + roman(count - value);
};
const NUMBERS = [String, lettered, roman];

/** How far in the text of each line begins, in steps, and the sign before it. */
export function signsOf(
  looks: readonly LineLook[],
): { readonly steps: number; readonly sign: string | undefined }[] {
  /** How far each depth has counted. */
  let counts: number[] = [];
  return looks.map((look) => {
    const { list, depth = 0 } = look;
    if (list === undefined) {
      counts = counts.slice(0, depth);
      return { steps: depth, sign: undefined };
    }
    const count = list === 'number' ? (counts[depth] ?? 0) + 1 : 0;
    counts = [...Array.from({ length: depth }, (_, i) => counts[i] ?? 0), count];
    const sign =
      list === 'number'
        ? `${NUMBERS[depth % NUMBERS.length]?.(count) ?? ''}.`
        : DOTS[Math.min(depth, DOTS.length - 1)];
    return { steps: depth + 1, sign };
  });
}
