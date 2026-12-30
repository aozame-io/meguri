/** What is not the same in two texts: the blocks of a document, or the words of one of them. */
import type { Block, Blocks } from './markdownBlocks';

/** More pairs than this take long to look at: then all in the middle counts as changed. */
const MOST = 4_000_000;

const sameAtStart = (a: readonly string[], b: readonly string[]): number => {
  const first = a.findIndex((one, i) => one !== b[i]);
  return first === -1 ? a.length : first;
};
/** The places of what is the same in both, in their order: as many as there can be. */
export function samePlaces(
  a: readonly string[],
  b: readonly string[],
): readonly (readonly [number, number])[] {
  const head = sameAtStart(a, b);
  const [restA, restB] = [a.slice(head), b.slice(head)];
  const tail = sameAtStart(restA.toReversed(), restB.toReversed());
  const [x, y] = [restA.slice(0, restA.length - tail), restB.slice(0, restB.length - tail)];
  const middle = x.length * y.length > MOST ? [] : longest(x, y, (one, other) => one === other);
  return [
    ...a.slice(0, head).map((_, i) => [i, i] as const),
    ...middle.map(([i, j]) => [head + i, head + j] as const),
    ...Array.from({ length: tail }, (_, i) => [a.length - tail + i, b.length - tail + i] as const),
  ];
}
function longest(
  a: readonly string[],
  b: readonly string[],
  isSame: (one: string, other: string) => boolean,
): [number, number][] {
  /** How many can still be the same from this place in `a` and that in `b` on. */
  const left = [new Uint32Array(b.length + 1)];
  a.toReversed().forEach((one) => {
    const after = left.at(-1) ?? new Uint32Array(b.length + 1);
    const row = new Uint32Array(b.length + 1);
    b.toReversed().forEach((other, back) => {
      const j = b.length - 1 - back;
      row[j] = isSame(one, other)
        ? (after[j + 1] ?? 0) + 1
        : Math.max(after[j] ?? 0, row[j + 1] ?? 0);
    });
    left.push(row);
  });
  left.reverse();
  let from = 0;
  return a.flatMap((one, i) => {
    const j = b.findIndex((other, at) => at >= from && isSame(one, other));
    if (j === -1 || (left[i + 1]?.[j + 1] ?? 0) + 1 !== left[i]?.[from]) return [];
    from = j + 1;
    return [[i, j]];
  });
}

/** With less in common the marks would only be noise. */
const ALIKE = 0.5;

export type Word = { readonly text: string; readonly from: number; readonly to: number };
const wordsIn = (text: string): Word[] =>
  [...new Intl.Segmenter(undefined, { granularity: 'word' }).segment(text)].map(
    ({ segment, index }) => ({ text: segment, from: index, to: index + segment.length }),
  );

/** The words that are gone from the one, and those that came in the other. Nothing when they are too different. */
export function changedWords(was: string, now: string): [Word[], Word[]] {
  const [a, b] = [wordsIn(was), wordsIn(now)];
  const same = samePlaces(
    a.map(({ text }) => text),
    b.map(({ text }) => text),
  );
  if (same.length < ALIKE * Math.max(a.length, b.length)) return [[], []];
  const [left, right] = [new Set(same.map(([i]) => i)), new Set(same.map(([, j]) => j))];
  return [a.filter((_, i) => !left.has(i)), b.filter((_, j) => !right.has(j))];
}

const saidIn = (text: string): string[] =>
  wordsIn(text).flatMap((word) => (/[\p{L}\p{N}]/u.test(word.text) ? [word.text] : []));
/** Whether one text is the other in other words. */
function isAlike(one: string, other: string): boolean {
  const [a, b] = [saidIn(one), saidIn(other)];
  return samePlaces(a, b).length > ALIKE * Math.max(a.length, b.length);
}

export type TextChange = {
  readonly kind: 'new' | 'gone' | 'changed';
  /** The blocks as they were, from that place on, and as they are. */
  readonly was: readonly Block[];
  readonly from: number;
  readonly now: readonly Block[];
  readonly at: number;
};
export type TextPart = { readonly kind: 'same'; readonly block: Block } | TextChange;

/** The document as it is now, with what is gone where it was. */
export function comparedTexts({ all: was }: Blocks, { all: now }: Blocks): readonly TextPart[] {
  const pairs = samePlaces(
    was.map(({ text }) => text),
    now.map(({ text }) => text),
  );
  const ends = [...pairs, [was.length, now.length] as const];
  return ends.flatMap(([i, j], count): TextPart[] => {
    const [from, at] = count === 0 ? [0, 0] : (pairs[count - 1] ?? [0, 0]).map((one) => one + 1);
    const block = now[j];
    const changes = changesIn(was.slice(from, i), from ?? 0, now.slice(at, j), at ?? 0);
    const same: TextPart[] = block === undefined ? [] : [{ kind: 'same', block }];
    return [changes, same].flat();
  });
}
const textsOf = (blocks: readonly Block[]): string[] => blocks.map(({ text }) => text);
/** With more pairs of blocks than this nobody looks which was which. */
const FEW = 400;
/** What became of the blocks between two that are the same. One that was only put in other words is told as that. */
function changesIn(
  was: readonly Block[],
  from: number,
  now: readonly Block[],
  at: number,
): TextChange[] {
  if (was.length <= 1 && now.length <= 1) {
    if (was.length + now.length === 0) return [];
    const kind = was.length === 0 ? 'new' : now.length === 0 ? 'gone' : 'changed';
    return [{ kind, was, from, now, at }];
  }
  const pairs = was.length * now.length > FEW ? [] : longest(textsOf(was), textsOf(now), isAlike);
  const [first] = pairs;
  if (first === undefined) {
    const gone = { kind: 'gone', was, from, now: [], at } as const;
    const come = { kind: 'new', was: [], from: from + was.length, now, at } as const;
    return [...(was.length === 0 ? [] : [gone]), ...(now.length === 0 ? [] : [come])];
  }
  const [i, j] = first;
  return [
    ...changesIn(was.slice(0, i), from, now.slice(0, j), at),
    ...changesIn(was.slice(i, i + 1), from + i, now.slice(j, j + 1), at + j),
    ...changesIn(was.slice(i + 1), from + i + 1, now.slice(j + 1), at + j + 1),
  ];
}

/** At the end of a file there is no empty line, and what comes to stand there needs one. */
const apart = (block: Block): Block =>
  /\n[^\S\n]*\n/u.test(block.gap) ? block : { ...block, gap: '\n\n' };
/** The text with one change as it was before. */
export function takenBack(before: Blocks, { lead, all }: Blocks, change: TextChange): Blocks {
  const { was, from, at } = change;
  const next = at + change.now.length;
  const isLast = next === all.length;
  const back = was.map((block, i) =>
    i === was.length - 1 && !isLast && from + was.length === before.all.length
      ? apart(block)
      : block,
  );
  const head = all
    .slice(0, at)
    .map((block, i) => (i === at - 1 && isLast && was.length > 0 ? apart(block) : block));
  const end = all.at(-1)?.gap ?? '\n';
  const whole = [...head, ...back, ...all.slice(next)];
  const last = whole.at(-1);
  return { lead, all: last === undefined ? [] : [...whole.slice(0, -1), { ...last, gap: end }] };
}
