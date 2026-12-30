/** What a text says that did not come into the drawing. */
import { leftOutOf } from '@meguri-dev/core/internal';

const KEY_TO = 'REFERENCES ';
/** The tables that a key points to, where the text makes none of that name. */
export const absentIn = (text: string): string[] =>
  leftOutOf(text).flatMap(([what]) => (what.startsWith(KEY_TO) ? [what.slice(KEY_TO.length)] : []));

/** What else has no place there: `CHECK (2), VIEW (1)`. */
export const othersIn = (text: string): string[] =>
  leftOutOf(text).flatMap(([what, count]) =>
    what.startsWith(KEY_TO) ? [] : [`${what} (${String(count)})`],
  );
