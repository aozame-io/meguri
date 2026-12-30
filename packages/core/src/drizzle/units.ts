/** What stands between brackets in TypeScript, entry by entry: put together again, all that nobody changed is as it was. */
import type { Unit } from '../written/sqlScript';
import type { Span } from './nodes';

export type { Unit } from '../written/sqlScript';
export type List = {
  readonly units: readonly Unit[];
  /** What comes before the first entry that belongs to the bracket, and what comes behind the last one. */
  readonly head: string;
  readonly tail: string;
  /** Whether there is a comma behind the last one. */
  readonly isEnded: boolean;
  /** The space before an entry at the beginning of a line. */
  readonly indent: string;
};

const BETWEEN = /(?:\s+|\/\/[^\n]*|\/\*[\s\S]*?\*\/)*/uy;
const REMARK = /[^\S\n]*(?:\/\/[^\n]*|\/\*[^\n]*?\*\/(?=[^\S\n]*\n))/uy;
const foundAt = (pattern: RegExp, text: string, at: number): string => {
  pattern.lastIndex = at;
  return pattern.exec(text)?.[0] ?? '';
};
/** The space at the beginning of the line that a place is in. */
export const indentAt = (text: string, at: number): string =>
  /^[^\S\n]*/u.exec(text.slice(text.lastIndexOf('\n', at - 1) + 1))?.[0] ?? '';

/** `around` goes from the bracket that opens to behind the one that closes. */
export function listOf(text: string, around: Span, spans: readonly Span[]): List {
  const open = around.start + 1;
  const head = foundAt(REMARK, text, open);
  let at = open + head.length;
  let isEnded = false;
  const units = spans.map(({ start, end }): Unit => {
    const past = end + foundAt(BETWEEN, text, end).length;
    isEnded = text[past] === ',';
    const stop = isEnded ? past + 1 : end;
    const remark = foundAt(REMARK, text, stop);
    const unit = {
      gap: text.slice(at, start),
      raw: text.slice(start, end),
      pre: isEnded ? text.slice(end, past) : '',
      remark,
    };
    at = stop + remark.length;
    return unit;
  });
  const line = indentAt(text, around.start);
  return { units, head, tail: text.slice(at, around.end - 1), isEnded, indent: line };
}
export const withGap = (unit: Unit, gap: string): Unit => ({ ...unit, gap });
const isOpen = (text: string): boolean => /(?:^|[^:])\/\/[^\n]*$/u.test(text);
/** The text with its brackets. */
export function textOfList({ units, head, tail, isEnded }: List, brackets = '{}'): string {
  const texts = units.flatMap(({ gap, raw, pre, remark }, i) => [
    gap,
    raw,
    i < units.length - 1 || isEnded ? `${pre},` : '',
    remark,
  ]);
  // Nothing may get into the comment of the line before it
  let before = '';
  const whole = [head, ...texts, tail]
    .filter((one) => one !== '')
    .map((one) => {
      const isIn = before.trimStart().startsWith('//') && isOpen(before) && !/^\s*\n/u.test(one);
      before = one;
      return isIn ? `\n${one}` : one;
    });
  return `${brackets[0] ?? ''}${whole.join('')}${brackets[1] ?? ''}`;
}
const spaceOf = (unit: Unit | undefined): string | undefined => unit && /\s*$/u.exec(unit.gap)?.[0];
/** The space that a new entry gets before it, as the others have it. */
export function gapIn({ units, indent }: List): string {
  const [first, second] = [spaceOf(units[0]), spaceOf(units[1])];
  if (first === undefined) return `\n${indent}  `;
  const own = second ?? first;
  const line = own.lastIndexOf('\n');
  if (line === -1) return first.includes('\n') ? first : ' ';
  return own.slice(line);
}
export const newUnit = (list: List, raw: string): Unit => ({
  gap: gapIn(list),
  raw,
  pre: '',
  remark: '',
});
/** With other entries. One that had none until now opens up. */
export function withUnits(list: List, units: readonly Unit[]): List {
  if (list.units.length > 0 || units.length === 0) return { ...list, units };
  const tail = list.tail.trim() === '' ? `\n${list.indent}` : list.tail;
  return { ...list, units, tail, isEnded: true };
}
