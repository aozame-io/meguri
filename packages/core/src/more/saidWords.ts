/** How a value is written where another one stood. */
import { quoted, spelledOpen } from '../written/saying';
import type { Kind } from './kind';

/** In quotes where it had some. `signs` would end it when it has none. */
export const openWords =
  (signs: RegExp): Kind['write'] =>
  (_, value, old) => {
    if (/^["'`]/u.test(old)) return quoted(value);
    return value === '' ? undefined : spelledOpen(value, signs);
  };
/** In quotes as soon as there is more in it than `plain` allows. */
export const quotedWords =
  (plain: RegExp): Kind['write'] =>
  (_, value, old) =>
    old.startsWith('"') || !plain.test(value) ? quoted(value) : value;
