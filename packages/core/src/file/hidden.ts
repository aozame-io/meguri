/** How a file says that a paint or an effect is there, but not drawn: the word `off` in a style, `"off": true` in our own form. */
import type { Hideable } from '../layered';
import { flag, partsOf } from './values';

export const OFF = 'off';
/** The other words of a paint or an effect, and whether it is hidden. */
export const withoutOff = (all: readonly string[]): { words: string[]; hidden: Hideable } => ({
  words: all.filter((word) => word !== OFF),
  hidden: all.includes(OFF) ? { off: true } : {},
});
export const readHidden = (value: unknown, at: string): Hideable =>
  partsOf(value, at).get('off', flag, false) ? { off: true } : {};
