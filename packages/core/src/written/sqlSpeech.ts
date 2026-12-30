/** A language that the tables of a database are told in: SQL, or a schema of a program. */
import type { Dialect } from '../database/types';
import { saysAll, SQL_WORDS } from './sqlCheck';
import { mended } from './sqlMend';
import { readAll, type SqlRead } from './sqlRead';
import { scriptOf, textOf } from './sqlScript';
import type { Wanted } from './sqlWanted';

export type Speech = {
  /** Throws a `DiagramError`. */
  readonly read: (text: string) => SqlRead;
  readonly dialectOf: (text: string) => Dialect;
  /** What a table of the drawing is called there. */
  readonly nameOf: (name: string, dialect: Dialect) => string;
  /** The text with all that the drawing wants, as far as there are words for it. */
  readonly mended: (text: string, wanted: Wanted) => string;
  /** Whether a text says all that. */
  readonly isWhole: (text: string, wanted: Wanted) => boolean;
};

/** Which database a text is for, by words that only one of them has. */
function dialectOf(text: string): Dialect {
  if (/\bAUTOINCREMENT\b|\bPRAGMA\b|\bWITHOUT\s+ROWID\b/iu.test(text)) return 'sqlite';
  return /`|\bAUTO_INCREMENT\b|\bENGINE\s*=|\bCOMMENT\s*=?\s*'/iu.test(text) ? 'mysql' : 'postgres';
}
export const SQL: Speech = {
  read: readAll,
  dialectOf,
  nameOf: (name) => name,
  mended: (text, wanted) => textOf(mended(scriptOf(text), wanted)),
  isWhole: (text, wanted) => saysAll(text, wanted, SQL_WORDS(wanted.dialect)),
};
