/**
 * What comes from outside: files, links, the storage of the browser, other windows. It is checked once, where it comes in, by
 * a schema of Valibot, which also says how much of it there can be. Everything behind that relies on the types.
 */
import {
  type BaseIssue,
  finite,
  maxLength,
  maxValue,
  minValue,
  number as aNumber,
  pipe,
  string as aText,
} from 'valibot';

/**
 * How much is taken at most. Far more than a drawing has, and less than what a browser breaks at: ten thousand shapes and
 * large pictures are well within.
 */
export const MOST = {
  /** The bytes of a file, and the characters of a text that may hold pictures. A browser has no room for a longer text. */
  file: 500_000_000,
  /** The characters of a text that somebody wrote. */
  text: 20_000_000,
  /** The characters of a name or an id. */
  name: 100_000,
  /** The entries of a list, and the things in a drawing. */
  list: 2_000_000,
  /** The cells of a table of texts, and its rows and columns. A browser cannot scroll much further than these rows reach. */
  cells: 2_000_000,
  rows: 500_000,
  columns: 16_384,
  /** The files of a folder or an archive that is taken in as a whole, such as a catalog. */
  files: 50_000,
  /** The largest number: all whole ones up to there are exact. */
  number: Number.MAX_SAFE_INTEGER,
  /** How far out a place on the sheet can be. Beyond this nothing can be drawn, and a file with it is broken. */
  far: 1e7,
} as const;

export const textUpTo = (most: number) => pipe(aText(), maxLength(most));
/** No `NaN` and nothing without an end. */
export const numberUpTo = (most: number) =>
  pipe(aNumber(), finite(), minValue(-most), maxValue(most));

/** Whether what is wrong is only that there is too much of it. */
export const isTooMuch = ({ type }: BaseIssue<unknown>): boolean =>
  type === 'max_length' || type === 'max_value' || type === 'max_size';
