/** The C4 model, which Mermaid and PlantUML tell in nearly the same words: what each kind is called in its box, and how it looks. */
import { type Color, NO_COLOR } from '../brands';
import type { SketchLook } from './sketch';

const looks = (fill: Color, color: Color = '#ffffff'): SketchLook => ({
  fill,
  stroke: fill,
  color,
});
/** `isMade` says that what a thing is made with stands before what is said about it. */
export const CONTEXT_KINDS = {
  Person: { said: 'Person', look: looks('#0b4884'), isMade: false },
  System: { said: 'Software System', look: looks('#1c6ab5'), isMade: false },
  Container: { said: 'Container', look: looks('#3f85c6'), isMade: true },
  Component: { said: 'Component', look: looks('#a9cdf0', '#10202f'), isMade: true },
} as const;
export type ContextKind = keyof typeof CONTEXT_KINDS;
export const isContextKind = (word: string): word is ContextKind =>
  Object.hasOwn(CONTEXT_KINDS, word);

/** Of what others look after. */
export const OUTSIDE = looks('#8a8f98');
export const BOUNDARY_LOOK: SketchLook = { fill: NO_COLOR, stroke: '#6b7280', dash: [6, 4] };
export const RELATION_LOOK: SketchLook = { stroke: '#6b7280', dash: [6, 4] };

/** A line of a description is no longer than this. */
const WIDE = 32;
const FULL = new RegExp(String.raw`(.{1,${String(WIDE)}})(?: +|$)`, 'gmu');
export const wrapped = (text: string): string =>
  text
    .replaceAll(FULL, '$1\n')
    .replaceAll(/\n{2,}/gu, '\n')
    .trimEnd();
/** Without the ends of lines that were only made because no more words had room there. */
const unwrapped = (text: string): string => {
  const [first = '', ...others] = text.split('\n');
  return others.reduce(
    ({ all, last }, line) => {
      const [word = ''] = line.split(' ');
      const isFull = last.length + 1 + word.length > WIDE;
      return { all: `${all}${isFull ? ' ' : '\n'}${line}`, last: line };
    },
    { all: first, last: first },
  ).all;
};
/** A description as somebody wrote it, from the lines in a box. It comes to the same when it is wrapped and read again. */
export function calm(text: string): string {
  const once = unwrapped(text);
  const again = unwrapped(wrapped(once));
  return again === text ? again : calm(again);
}
