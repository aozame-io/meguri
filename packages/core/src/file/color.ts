/**
 * The colors of a file. Only what is certainly a color gets through: the value ends in an attribute of the picture, where
 * `url(…)` would fetch something.
 */
import type { Brand } from 'valibot';

/** One that is written in the code begins with `#`, and needs no more than that. Every other one was checked. */
export type ColorText = (string & Brand<'Color'>) | `#${string}`;
const COLOR =
  /^(?:#(?:[\da-f]{3,4}|[\da-f]{6}|[\da-f]{8})|[a-z]+|(?:rgb|hsl)a?\([\d\s.,%/+-]+(?:deg)?[\d\s.,%/+-]*\))$/iu;
/** One color for a light page and one for a dark one: the paper here is light. */
const PAIR = /^light-dark\((?<light>(?:[^(),]|\([^()]*\))+),/iu;

/** Words of CSS that name no color of their own. Another one, `inherit`, has a meaning in files: see `borrowing.ts`. */
const NO_COLOR = /^(?:none|initial|unset|revert|transparent|currentcolor|auto)?$/iu;

const isColor = (text: string): text is ColorText => COLOR.test(text);
/** The color, or nothing for `none` and for what is no color. `default` is what the caller says. */
export function colorOf(value: string | undefined, standard?: ColorText): ColorText | undefined {
  if (value === undefined) return standard;
  const text = value.trim();
  if (text === 'default') return standard;
  const light = PAIR.exec(text)?.groups?.['light'];
  if (light !== undefined) return colorOf(light, standard);
  if (NO_COLOR.test(text) || !isColor(text)) return undefined;
  return text;
}
