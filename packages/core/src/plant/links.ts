/** Lines of PlantUML between two things: `A "1" *-[#red]-> "many" B : has >`. */
import type { SketchEdge } from '../written/sketch';
import { lineLookIn, saidIn } from './text';

const HEADS: Readonly<Record<string, string>> = {
  '<|': 'blockHollow',
  '<||': 'blockHollow',
  '<|:': 'blockHollow',
  '^': 'blockHollow',
  '<<': 'classic',
  '<': 'open',
  '*': 'diamond',
  o: 'diamondHollow',
  '+': 'oval',
  '#': 'oval',
  '@': 'oval',
  '0': 'oval',
  '()': 'oval',
  '(0': 'oval',
  '0)': 'oval',
  '(': 'oval',
  ')': 'oval',
  x: 'cross',
  '}o': 'ERzeroToMany',
  '}|': 'ERoneToMany',
  '|o': 'ERzeroToOne',
  '||': 'ERmandOne',
  '}': 'ERmany',
};
const TURNED: Readonly<Record<string, string>> = { '<': '>', '}': '{', '(': ')', ')': '(' };
const mirrored = (sign: string): string =>
  sign
    .split('')
    .toReversed()
    .map((letter) => TURNED[letter] ?? letter)
    .join('');
const escaped = (text: string): string => text.replaceAll(/[|{}()*+^]/gu, String.raw`\$&`);
const longestFirst = Object.keys(HEADS).toSorted((a, b) => b.length - a.length);
const LEFT = longestFirst.map(escaped).join('|');
const RIGHT = longestFirst
  .map(
    (sign) =>
      escaped(mirrored(sign)) + (/^[ox0]$/u.test(sign) ? String.raw`(?![\p{L}\p{N}_])` : ''),
  )
  .join('|');
const ENDS = new Map(Object.entries(HEADS).map(([sign, head]) => [mirrored(sign), head]));

const WAY = '(?:left|right|up|down|le|ri|do|l|r|u|d)';
/** A line with its heads, as a part of a pattern. */
export const LINK = String.raw`(?<start>${LEFT})?(?<line>[-.=~]+)(?:(?:\(0\)?|0\)?)(?=[-.=~]))?(?:\[(?<style>[^\]]*)\])?(?:(?<way>${WAY})(?=[-.=~[]))?(?:\[(?<more>[^\]]*)\])?(?<rest>[-.=~]*)(?<end>${RIGHT})?`;

type Found = Readonly<Record<string, string | undefined>>;
const lookOf = (line: string) => {
  if (line.includes('.')) return { dash: [3, 3] };
  if (line.includes('~')) return { dash: [1, 3] };
  return line.includes('=') ? { strokeWidth: 2 } : {};
};
/** What `LINK` found. `>` beside the text says which way to read it. */
export function linkIn(found: Found): Omit<SketchEdge, 'from' | 'to'> {
  const { start = '', line = '', style = '', way = '', more = '', rest = '', end = '' } = found;
  const { label = '', startLabel, endLabel } = found;
  const styles = `${style},${more}`;
  return {
    label: saidIn(label.trim().replaceAll(/^[<>]\s|\s[<>]$/gu, '')),
    start: HEADS[start] ?? 'none',
    end: ENDS.get(end) ?? 'none',
    startLabel: startLabel === undefined ? undefined : saidIn(startLabel),
    endLabel: endLabel === undefined ? undefined : saidIn(endLabel),
    look: { ...lookOf(line + rest), ...lineLookIn(styles) },
    hidden: /\bhidden\b/iu.test(styles),
    isBack: /^[ul]/u.test(way),
  };
}
