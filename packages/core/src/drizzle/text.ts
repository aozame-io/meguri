/** Whether a text is a schema of Drizzle. What reads it is larger, and comes when there is one (later.ts). */
import type { Dialect } from '../database/types';

const TABLE = /\b(?:pg|mysql|sqlite|cockroach|mssql|singlestore)Table(?:Creator|\.withRLS)?\s*\(/u;
const CORE = /\bfrom\s*["']drizzle-orm\/[a-z]+-core["']/u;
/** The databases whose schemas can be written as well, by the words for them in Drizzle. */
const DIALECTS = { pg: 'postgres', mysql: 'mysql', sqlite: 'sqlite' } as const;
export function dialectOfDrizzle(text: string): Dialect | undefined {
  const word =
    /\bfrom\s*["']drizzle-orm\/(?<word>[a-z]+)-core["']/u.exec(text)?.groups?.['word'] ??
    /\b(?<word>[a-z]+)Table(?:Creator|\.withRLS)?\s*\(/u.exec(text)?.groups?.['word'];
  return word === 'pg' || word === 'mysql' || word === 'sqlite' ? DIALECTS[word] : undefined;
}
export const isDrizzle = (text: string): boolean =>
  TABLE.test(text) || (CORE.test(text) && /\.table\s*\(/u.test(text));
