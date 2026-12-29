/** Whether SQL breaks off in the middle of something, as it does all the time while somebody types it. */
import { nameAt, outside, placedTokens, statementsIn, upper, type Placed } from './sqlTokens';

/** What a statement can begin with. Any other word is one that is not written to its end. */
const STARTS = new Set(
  'CREATE ALTER COMMENT DROP INSERT UPDATE DELETE SELECT WITH SET BEGIN COMMIT ROLLBACK START END USE PRAGMA GRANT REVOKE TRUNCATE ANALYZE VACUUM EXPLAIN DO CALL EXEC EXECUTE LOCK UNLOCK RENAME REPLACE REINDEX REFRESH SECURITY IF PRINT DECLARE COPY DELIMITER'.split(
    ' ',
  ),
);
/** What can be made. */
const MADE = new Set(
  'TABLE INDEX VIEW TYPE TRIGGER FUNCTION PROCEDURE DOMAIN POLICY RULE EVENT SCHEMA DATABASE SEQUENCE EXTENSION ROLE USER LOGIN CAST COLLATION AGGREGATE OPERATOR PUBLICATION SUBSCRIPTION SERVER STATISTICS TABLESPACE LANGUAGE SYNONYM'.split(
    ' ',
  ),
);

/** A quotation mark or a comment that nothing closes. */
const isOpen = ({ token, end }: Placed, next: Placed | undefined): boolean =>
  /^['"`]$/u.test(token) || (token === '/' && next?.token === '*' && next.start === end);

type LineOf = (one: Placed) => number;
/**
 * A bracket that nothing closes. The one after it closes it by mistake, so it is looked for by its line: one on which more
 * is opened than closed, or else the first bracket, around all the columns.
 */
function leftOpen(statement: readonly Placed[], lineOf: LineOf): Placed | undefined {
  // The next statement was taken for a part of this one
  const next = statement.findIndex(({ token }, i) => i > 0 && upper(token) === 'CREATE');
  const own = next === -1 ? statement : statement.slice(0, next);
  const [first, ...inner] = own.filter(({ token }) => token === '(' || token === ')');
  const byLine = [...Map.groupBy(inner, lineOf).values()];
  const more = byLine.findLast(
    (all) => 2 * all.filter(({ token }) => token === '(').length > all.length,
  );
  return more?.[0] ?? first;
}
/** The first bracket that has no other one, or else the word at which the statement breaks off. */
function brokenAt(statement: readonly Placed[], lineOf: LineOf): Placed | undefined {
  const open: Placed[] = [];
  const stray = statement.find((one) => {
    if (one.token === '(') open.push(one);
    return one.token === ')' && open.pop() === undefined;
  });
  if (stray !== undefined || open.length > 0) return stray ?? leftOpen(statement, lineOf);
  const words = statement.map(({ token }) => token);
  const [first] = statement;
  if (!STARTS.has(upper(words[0]))) return first;
  if (upper(words[0]) !== 'CREATE') return undefined;
  // The words before it can be many: `CREATE OR REPLACE TEMPORARY VIEW`
  const at = words.slice(0, 12).findIndex((word) => MADE.has(upper(word)));
  if (at === -1) return first;
  if (upper(words[at]) !== 'TABLE') return undefined;
  const from = upper(words[at + 1]) === 'IF' ? at + 4 : at + 1;
  const isNamed = /^[\p{L}_#@"`[]/u.test(words[from] ?? '');
  const { end } = nameAt(words, from);
  // Nothing is said of it yet
  return isNamed && words[end] !== undefined ? undefined : first;
}

/** The line at which SQL breaks off, or nothing where all of it is written to its end. */
export function unfinishedLine(text: string): number | undefined {
  const tokens = placedTokens(text);
  const lineOf: LineOf = ({ start }) => [...text.slice(0, start).matchAll(/\n/gu)].length + 1;
  const open = tokens.find((one, i) => isOpen(one, tokens[i + 1]));
  if (open !== undefined) return lineOf(open);
  const statements = statementsIn(tokens, ({ token }) => token);
  const broken = statements
    .map((statement) => brokenAt(statement, lineOf))
    .find((one) => one !== undefined);
  if (broken !== undefined) return lineOf(broken);
  const hasTable = statements.some((statement) => {
    const words = outside(statement.map(({ token }) => token)).map(upper);
    return words[0] === 'CREATE' && words.includes('TABLE');
  });
  return hasTable ? undefined : 1;
}
