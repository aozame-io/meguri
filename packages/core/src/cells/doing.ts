/** What each function and each sign of a sum does with what it is given. */
import { testOf } from './comparing';
import type { FunctionName } from './functions';
import {
  isBlock,
  isTrue,
  isWrong,
  numberOf,
  ProblemError,
  textOf,
  type Given,
  type Worth,
} from './values';

const allOf = (given: readonly Given[]): readonly Worth[] =>
  given.flatMap((one) => (isBlock(one) ? one.block : [one]));
/** The numbers among them: words and empty cells do not count. */
function numbersOf(given: readonly Given[]): readonly number[] {
  return allOf(given).flatMap((worth) => {
    if (isWrong(worth)) throw new ProblemError(worth.wrong);
    return typeof worth === 'number' ? [worth] : [];
  });
}
const sumOf = (numbers: readonly number[]): number => numbers.reduce((sum, one) => sum + one, 0);
function averageOf(numbers: readonly number[]): number {
  if (numbers.length === 0) throw new ProblemError('zero');
  return sumOf(numbers) / numbers.length;
}
/** `Math.max(...)` breaks at a hundred thousand of them. */
const mostOf = (numbers: readonly number[], isMore: (a: number, b: number) => boolean): number =>
  numbers.reduce<number | undefined>(
    (most, one) => (most === undefined || isMore(one, most) ? one : most),
    undefined,
  ) ?? 0;
function medianOf(numbers: readonly number[]): number {
  const sorted = numbers.toSorted((a, b) => a - b);
  const half = sorted.length / 2;
  const [low, high] = [sorted[Math.ceil(half) - 1], sorted[Math.floor(half)]];
  if (low === undefined || high === undefined) throw new ProblemError('value');
  return (low + high) / 2;
}
const rounded =
  (by: (value: number) => number) =>
  (value: number, digits: number): number => {
    const scale = 10 ** Math.max(-15, Math.min(15, Math.trunc(digits)));
    // 1.005 is a little less than that in a computer
    const size = by(Number((Math.abs(value) * scale).toPrecision(15))) / scale;
    return value < 0 ? -size : size;
  };

/** The numbers beside the cells that the condition holds for. */
function numbersIf([where, condition, of = where]: readonly Given[]): readonly number[] {
  const test = testOf(textOf(single(condition)));
  const values = allOf([of]);
  return allOf([where]).flatMap((worth, i) => {
    const value = values[i];
    return test(worth) && typeof value === 'number' ? [value] : [];
  });
}
export function single(given: Given): Worth {
  if (!isBlock(given)) return given;
  if (given.block.length !== 1) throw new ProblemError('value');
  return given.block[0];
}
const numberIn = (given: Given, usual?: number): number =>
  given === undefined && usual !== undefined ? usual : numberOf(single(given));

/** `IF` and `IFERROR` are not among them: they do not look at all that they are given. */
export const DONE: Readonly<
  Record<Exclude<FunctionName, 'IF' | 'IFERROR'>, (given: readonly Given[]) => Worth>
> = {
  SUM: (given) => sumOf(numbersOf(given)),
  AVERAGE: (given) => averageOf(numbersOf(given)),
  MIN: (given) => mostOf(numbersOf(given), (a, b) => a < b),
  MAX: (given) => mostOf(numbersOf(given), (a, b) => a > b),
  COUNT: (given) => allOf(given).filter((one) => typeof one === 'number').length,
  COUNTA: (given) => allOf(given).filter((one) => one !== undefined).length,
  MEDIAN: (given) => medianOf(numbersOf(given)),
  PRODUCT: (given) => numbersOf(given).reduce((product, one) => product * one, 1),
  SUMIF: (given) => sumOf(numbersIf(given)),
  COUNTIF: ([where, condition]) => allOf([where]).filter(testOf(textOf(single(condition)))).length,
  AVERAGEIF: (given) => averageOf(numbersIf(given)),
  ROUND: ([value, digits]) => rounded(Math.round)(numberIn(value), numberIn(digits, 0)),
  ROUNDUP: ([value, digits]) => rounded(Math.ceil)(numberIn(value), numberIn(digits, 0)),
  ROUNDDOWN: ([value, digits]) => rounded(Math.floor)(numberIn(value), numberIn(digits, 0)),
  INT: ([value]) => Math.floor(numberIn(value)),
  ABS: ([value]) => Math.abs(numberIn(value)),
  MOD([value, by]) {
    const [of, size] = [numberIn(value), numberIn(by)];
    if (size === 0) throw new ProblemError('zero');
    return of - size * Math.floor(of / size);
  },
  AND: (given) => allOf(given).every((one) => one === undefined || isTrue(one)),
  OR: (given) => allOf(given).some((one) => one !== undefined && isTrue(one)),
  NOT: ([value]) => !isTrue(single(value)),
  CONCATENATE: (given) => allOf(given).map(textOf).join(''),
  LEN: ([value]) => textOf(single(value)).length,
};
export const COUNTED: Readonly<Record<string, (a: number, b: number) => number>> = {
  '+': (a, b) => a + b,
  '-': (a, b) => a - b,
  '*': (a, b) => a * b,
  '/'(a, b) {
    if (b === 0) throw new ProblemError('zero');
    return a / b;
  },
  '^': (a, b) => a ** b,
};
