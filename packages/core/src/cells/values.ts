/** What a cell can come to: a number, words, yes or no, nothing, or what is wrong with it. */
import { amountIn, amountText } from './amount';

/**
 * Why there is no result: `circle` when a cell needs itself, `zero` for a division by it, `gone` when a cell that it names was
 * removed, `value` for a sum with words, and `many` when it would take too long.
 */
export type Wrong = 'circle' | 'zero' | 'gone' | 'value' | 'many';
/** As other programs write them. */
const SAID: Readonly<Record<Wrong, string>> = {
  circle: '#CIRCLE!',
  zero: '#DIV/0!',
  gone: '#REF!',
  value: '#VALUE!',
  many: '#NUM!',
};
/** Nothing for an empty cell. */
export type Worth = number | string | boolean | { readonly wrong: Wrong } | undefined;
export const isWrong = (worth: unknown): worth is { readonly wrong: Wrong } =>
  typeof worth === 'object' && worth !== null;

/** Everything that a range names, from its first cell on. */
type Block = { readonly block: readonly Worth[] };
export type Given = Worth | Block;
export const isBlock = (given: Given): given is Block =>
  typeof given === 'object' && 'block' in given;

export class ProblemError extends Error {
  override readonly name = 'ProblemError';
  readonly wrong: Wrong;
  constructor(wrong: Wrong) {
    super(wrong);
    this.wrong = wrong;
  }
}
/** Signs that keep a text from being read as something else: `'=1` says `=1`. */
export const plainText = (text: string): string =>
  /^'[=+\-@＝＋－＠\t\r]/u.test(text) ? text.slice(1) : text;

export const numberOf = (worth: Worth): number => {
  if (isWrong(worth)) throw new ProblemError(worth.wrong);
  if (worth === undefined) return 0;
  const value = typeof worth === 'string' ? amountIn(worth) : Number(worth);
  if (value === undefined) throw new ProblemError('value');
  return value;
};
export const said = (worth: Worth): string => {
  if (worth === undefined) return '';
  if (isWrong(worth)) return SAID[worth.wrong];
  if (typeof worth === 'number') return amountText(worth);
  return typeof worth === 'boolean' ? String(worth).toUpperCase() : worth;
};
export const textOf = (worth: Worth): string => {
  if (isWrong(worth)) throw new ProblemError(worth.wrong);
  return said(worth);
};
export const isTrue = (worth: Worth): boolean => {
  if (typeof worth !== 'string') return numberOf(worth) !== 0;
  if (/^(?:true|false)$/iu.test(worth)) return worth.toLowerCase() === 'true';
  return numberOf(worth) !== 0;
};
