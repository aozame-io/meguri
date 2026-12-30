/** What the cells of a table say, with the sums in them worked out: each one when it is asked for, and once. */
import { amountIn } from './amount';
import { isFormula, textAt, type Cells, type Spot } from './cells';
import { isSo } from './comparing';
import { COUNTED, DONE, single } from './doing';
import { treeOf, type Range, type Tree } from './formula';
import {
  isTrue,
  isWrong,
  numberOf,
  plainText,
  ProblemError,
  said,
  textOf,
  type Given,
  type Worth,
} from './values';

/** Every place that a sum names. */
function namesIn(tree: Tree): readonly Range[] {
  if ('spot' in tree) return [{ from: tree.spot, to: tree.spot }];
  if ('range' in tree) return [tree.range];
  if ('call' in tree) return tree.given.flatMap((one) => (one === undefined ? [] : namesIn(one)));
  if ('sign' in tree) return [...namesIn(tree.left), ...namesIn(tree.right)];
  if ('minus' in tree) return namesIn(tree.minus);
  return 'percent' in tree ? namesIn(tree.percent) : [];
}

export type Worths = {
  /** What a cell comes to. */
  readonly at: (row: number, column: number) => Worth;
  /** How that is written: a number that somebody typed stays as it is. */
  readonly shown: (row: number, column: number) => string;
  /** Whether it begins like a sum, and is none that we can read. */
  readonly isUnread: (row: number, column: number) => boolean;
};

/** So many cells are read for one that is asked for. */
const MOST_READ = 20_000_000;
const known = new WeakMap<Cells['rows'], Worths>();
/** The same table is worked out once. */
export function worthsOf(cells: Cells): Worths {
  const before = known.get(cells.rows);
  if (before !== undefined) return before;
  const worths = workingOut(cells);
  known.set(cells.rows, worths);
  return worths;
}

/** What it comes to, or why it does not. */
const tryOut = (work: () => Worth): Worth => {
  try {
    const result = work();
    return typeof result === 'number' && !Number.isFinite(result) ? { wrong: 'many' } : result;
  } catch (error) {
    if (error instanceof ProblemError) return { wrong: error.wrong };
    throw error;
  }
};

const WIDE = 2 ** 20;
const keyOf = ({ row, column }: Spot): number => row * WIDE + column;
function workingOut(cells: Cells): Worths {
  const { rows } = cells;
  /** Of the sums. Nothing is kept of plain cells, which are read faster than looked up. */
  const done = new Map<number, Worth>();
  let left = MOST_READ;
  const plain = (row: number, column: number): Worth => {
    const text = textAt(cells, row, column);
    if (text === '') return undefined;
    return amountIn(text) ?? plainText(text);
  };
  const treeAt = (row: number, column: number): Tree | undefined => {
    const text = textAt(cells, row, column);
    return isFormula(text) ? treeOf(text) : undefined;
  };
  const worthAt = (row: number, column: number): Worth =>
    treeAt(row, column) === undefined ? plain(row, column) : done.get(keyOf({ row, column }));

  function inRange<T>({ from, to }: Range, look: (row: number, column: number) => T): T[] {
    const last = Math.min(to.row, rows.length - 1);
    const height = Math.max(0, last - from.row + 1);
    const wide = to.column - from.column + 1;
    left -= height * wide;
    if (left < 0) throw new ProblemError('many');
    return Array.from({ length: height * wide }, (_, i) =>
      look(from.row + Math.floor(i / wide), from.column + (i % wide)),
    );
  }
  const blockOf = (tree: Tree | undefined): Given => {
    if (tree === undefined) return undefined;
    return 'range' in tree ? { block: inRange(tree.range, worthAt) } : resultOf(tree);
  };
  const resultOf = (tree: Tree): Worth => {
    if ('value' in tree) return tree.value;
    if ('gone' in tree) throw new ProblemError('gone');
    if ('spot' in tree) return worthAt(tree.spot.row, tree.spot.column);
    if ('range' in tree) return single(blockOf(tree));
    if ('minus' in tree) return -numberOf(resultOf(tree.minus));
    if ('percent' in tree) return numberOf(resultOf(tree.percent)) / 100;
    if ('sign' in tree) {
      const [a, b] = [resultOf(tree.left), resultOf(tree.right)];
      if (tree.sign === '&') return textOf(a) + textOf(b);
      const count = COUNTED[tree.sign];
      if (count !== undefined) return count(numberOf(a), numberOf(b));
      [a, b].filter(isWrong).forEach(({ wrong }) => {
        throw new ProblemError(wrong);
      });
      return isSo(tree.sign, a, b);
    }
    const { call, given } = tree;
    const [first, second, third] = given;
    if (call === 'IF') {
      const chosen = first !== undefined && isTrue(resultOf(first)) ? second : third;
      if (chosen !== undefined) return resultOf(chosen);
      return given.length < 3 ? false : 0;
    }
    if (call === 'IFERROR') {
      const result = tryOut(() => (first === undefined ? undefined : resultOf(first)));
      return isWrong(result) && second !== undefined ? resultOf(second) : result;
    }
    return DONE[call](given.map(blockOf));
  };
  /** The sums that this one still waits for. */
  const needs = (tree: Tree): readonly Spot[] =>
    namesIn(tree).flatMap((range) =>
      inRange(range, (row, column): Spot | undefined =>
        isFormula(textAt(cells, row, column)) &&
        !done.has(keyOf({ row, column })) &&
        treeAt(row, column) !== undefined
          ? { row, column }
          : undefined,
      ).filter((spot) => spot !== undefined),
    );
  /** Without calling itself: a sum that adds to the one above it may be the ten thousandth. */
  function workOut(spot: Spot): void {
    const waiting: Spot[] = [spot];
    const begun = new Set<number>();
    left = MOST_READ;
    // oxlint-disable-next-line no-restricted-syntax -- what a sum needs is only known when it is looked at
    while (waiting.length > 0) {
      const now = waiting.at(-1) ?? spot;
      const key = keyOf(now);
      const tree = done.has(key) ? undefined : treeAt(now.row, now.column);
      if (tree === undefined) {
        waiting.pop();
        continue;
      }
      let missing: readonly Spot[] = [];
      if (!begun.has(key)) {
        begun.add(key);
        const found = tryOut(() => {
          missing = needs(tree);
          return undefined;
        });
        if (isWrong(found)) done.set(key, found);
        // One that waits for this one needs itself
        missing
          .filter((one) => begun.has(keyOf(one)))
          .forEach((one) => {
            if (!done.has(keyOf(one))) done.set(keyOf(one), { wrong: 'circle' });
          });
      }
      if (missing.length > 0)
        missing.forEach((one) => {
          waiting.push(one);
        });
      else {
        if (!done.has(key))
          done.set(
            key,
            tryOut(() => resultOf(tree) ?? 0),
          );
        waiting.pop();
      }
    }
  }
  const at = (row: number, column: number): Worth => {
    if (treeAt(row, column) === undefined) return plain(row, column);
    const key = keyOf({ row, column });
    if (!done.has(key)) workOut({ row, column });
    return done.get(key);
  };
  return {
    at,
    shown: (row, column) =>
      treeAt(row, column) === undefined
        ? plainText(textAt(cells, row, column))
        : said(at(row, column)),
    isUnread: (row, column) =>
      isFormula(textAt(cells, row, column)) && treeAt(row, column) === undefined,
  };
}
