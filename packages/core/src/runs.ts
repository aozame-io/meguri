/** Texts of which each piece can look another way: parts of them, and what is changed about those. */
import type { Color } from './brands';
import type { ListKind } from './lists';
import type { RichText, Run, TextLook, Thing } from './model';

/** How letters look, where that is not as the whole text. */
export type Letters = Omit<Run, 'text'>;
/** How chosen letters look. A color or a size is left out where they have several. */
export type LettersSeen = {
  readonly bold: boolean;
  readonly italic: boolean;
  readonly underline: boolean;
  readonly strike: boolean;
  readonly color: Color | undefined;
  readonly size: number | undefined;
  /** The kind of list that the lines with these letters are in. */
  readonly list?: ListKind | undefined;
};

const SIGNS = ['bold', 'italic', 'underline', 'strike'] as const;
export type LetterSign = (typeof SIGNS)[number];
const KEYS = [
  ...SIGNS,
  'color',
  'size',
  'family',
  'back',
  'level',
  'align',
  'list',
  'depth',
  'above',
  'below',
  'cell',
  'cellBack',
  'merged',
  'upward',
] as const;
export const alike = (a: Letters, b: Letters): boolean => KEYS.every((key) => a[key] === b[key]);
export const sameLetters = (a: RichText, b: RichText): boolean =>
  a.length === b.length &&
  a.every((run, i) => {
    const other = b[i];
    return other?.text === run.text && alike(run, other);
  });

/** A line break in a cell, whose row goes on after it. */
export const CELL_BREAK = '\u{2028}';
/** A line with nothing but this is drawn as a rule, from one side of the text to the other. */
export const RULE = '\u{2E3B}';
/** Where those lines begin. */
export const ruleLines = (text: string): number[] =>
  [...text.matchAll(new RegExp(`^${RULE}$`, 'gmu'))].map(({ index }) => index);

/** Runs with the same look as one, and none that are empty. */
export function joined(runs: readonly Run[]): RichText {
  const out: Run[] = [];
  // oxlint-disable-next-line no-restricted-syntax -- each run may join the last one; runs for every text of a file
  for (const run of runs) {
    if (run.text === '') continue;
    const last = out.at(-1);
    if (last !== undefined && alike(last, run))
      out[out.length - 1] = { ...last, text: last.text + run.text };
    else out.push(run);
  }
  return out;
}

/** The letters from one place in the text to another. */
export function sliced(text: RichText, from: number, to = Infinity): RichText {
  let at = 0;
  return text.flatMap((run): Run[] => {
    const [start, end] = [Math.max(0, from - at), Math.max(0, to - at)];
    at += run.text.length;
    const inside = run.text.slice(start, end);
    return inside === '' ? [] : [{ ...run, text: inside }];
  });
}
/** Only what the run says itself. */
const lettersOf = (run: Run): Letters =>
  Object.fromEntries(KEYS.flatMap((key) => (run[key] === undefined ? [] : [[key, run[key]]])));
/** What each cell of a row begins with: a letter, or the tab before it. */
export const cellsBegun = (row: RichText): readonly Letters[] => [
  row[0]?.text.startsWith('\t') === false ? row[0] : {},
  ...row.flatMap((run) => [...run.text.matchAll(/\t/gu)].map(() => run)),
];
/** Which cells of a row belong to one above. One that somebody has written into is a cell of its own again. */
export const coveredIn = (row: RichText): readonly boolean[] => {
  const cells = row
    .map(({ text }) => text)
    .join('')
    .split('\t');
  return cellsBegun(row).map(({ upward }, i) => upward === true && cells[i]?.trim() === '');
};
/** The look of the letter before a place, which what is typed there has too. */
function lettersBefore(text: RichText, at: number): Letters {
  const [run] = sliced(text, Math.max(0, at - 1), Math.max(1, at));
  return run === undefined ? {} : lettersOf(run);
}

/** Without what is as the whole text is anyway. */
function bare(run: Run, whole: TextLook): Run {
  const look: Letters = whole;
  const own = Object.entries(lettersOf(run)).filter(
    ([key, value]) => value !== undefined && KEYS.some((one) => one === key && look[one] !== value),
  );
  return { text: run.text, ...Object.fromEntries(own) };
}

/** The text with other letters from one place to another. `undefined` makes them as the whole text is. */
export const withLetters = (
  text: RichText,
  [from, to]: readonly [number, number],
  change: Letters | undefined,
  look: TextLook,
): RichText =>
  joined([
    ...sliced(text, 0, from),
    ...sliced(text, from, to).map((run) =>
      change === undefined ? { text: run.text } : bare({ ...run, ...change }, look),
    ),
    ...sliced(text, to),
  ]);

/** The text with none of its own for what is said of the whole of it. */
export function withoutLetters(text: RichText, said: object): RichText {
  if (!text.some((run) => KEYS.some((key) => key in said && run[key] !== undefined))) return text;
  const left = (run: Run): Letters =>
    Object.fromEntries(Object.entries(lettersOf(run)).filter(([key]) => !(key in said)));
  return joined(text.map((run) => ({ text: run.text, ...left(run) })));
}

/** The text with something else from one place to another. */
export const spliced = (
  text: RichText,
  [from, to]: readonly [number, number],
  added: string,
): RichText =>
  joined([
    ...sliced(text, 0, from),
    { ...lettersBefore(text, from), text: added },
    ...sliced(text, to),
  ]);

const only = <T>(values: readonly T[]): T | undefined =>
  values.every((value) => value === values[0]) ? values[0] : undefined;
/** How the letters look from one place to another, or those that would be typed at one place. */
export function lettersSeen(
  text: RichText,
  [from, to]: readonly [number, number],
  look: TextLook,
): LettersSeen {
  const runs: Letters[] = from === to ? [lettersBefore(text, from)] : [...sliced(text, from, to)];
  const all = runs.length === 0 ? [{}] : runs;
  const have = (key: LetterSign): boolean => all.every((run) => run[key] ?? look[key]);
  return {
    bold: have('bold'),
    italic: have('italic'),
    underline: have('underline'),
    strike: have('strike'),
    color: only(all.map((run) => run.color ?? look.color)),
    size: only(all.map((run) => run.size ?? look.size)),
  };
}

/** A text that looked one way throughout goes on to, also when all of it is typed anew. */
export function keptLook(before: RichText, now: RichText): RichText {
  const [first] = before;
  if (first === undefined || !before.every((run) => alike(run, first))) return now;
  const letters = lettersOf(first);
  return joined(now.map((run) => (alike(run, {}) ? { ...run, ...letters } : run)));
}

/**
 * Files say which letters are bold, and not which of a bold text are not. So where some are not, the whole text is no
 * longer bold, and the others are by themselves.
 */
export function settledLetters(
  text: RichText,
  look: TextLook,
): { text: RichText; look: Partial<TextLook> } {
  const mixed = SIGNS.filter((key) => look[key] && text.some((run) => run[key] === false));
  const said = (run: Run): Letters =>
    Object.fromEntries(mixed.map((key) => [key, run[key] === false ? undefined : true]));
  return {
    text: mixed.length === 0 ? text : joined(text.map((run) => ({ ...run, ...said(run) }))),
    look: Object.fromEntries(mixed.map((key) => [key, false])),
  };
}

/** The thing with another text. What somebody writes is there to be seen. */
export const worded = (thing: Thing, text: RichText): Thing =>
  thing.kind === 'layer' || thing.textLook.unseen !== true
    ? { ...thing, text }
    : { ...thing, text, textLook: { ...thing.textLook, unseen: undefined } };
