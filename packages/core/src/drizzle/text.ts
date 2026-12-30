/** Whether a text is a schema of Drizzle. What reads it is larger, and comes when there is one (later.ts). */
const TABLE = /\b(?:pg|mysql|sqlite|cockroach|mssql|singlestore)Table(?:Creator|\.withRLS)?\s*\(/u;
const CORE = /\bfrom\s*["']drizzle-orm\/[a-z]+-core["']/u;
export const isDrizzle = (text: string): boolean =>
  TABLE.test(text) || (CORE.test(text) && /\.table\s*\(/u.test(text));
