/** Small parts of a schema of Drizzle as they are written: texts, names, comments. */

export const quoted = (text: string): string =>
  `'${text
    .replaceAll('\\', String.raw`\\`)
    .replaceAll("'", String.raw`\'`)
    .replaceAll('\n', String.raw`\n`)
    .replaceAll('\r', String.raw`\r`)}'`;
export const remark = (note: string | undefined, before = ''): string => {
  const said = (note ?? '').replaceAll(/\s+/gu, ' ').replaceAll('*/', '* /').trim();
  return said === '' ? '' : `${before}/** ${said} */\n`;
};
export const keyed = (name: string): string =>
  /^[\p{ID_Start}$_][\p{ID_Continue}$]*$/u.test(name) ? name : quoted(name);

/** Gives each its own name, with a number behind those that are there already. */
export function naming(taken: Iterable<string> = []) {
  const all = new Set(taken);
  return (...wanted: readonly string[]): string => {
    const last = wanted.at(-1) ?? '';
    const more = Array.from({ length: all.size + 1 }, (_, i) => `${last}${String(i + 2)}`);
    const own = [...wanted, ...more].find((one) => !all.has(one)) ?? last;
    all.add(own);
    return own;
  };
}
const ACTIONS = new Set(['cascade', 'set null', 'set default', 'restrict', 'no action']);
export const actionOf = (what = ''): string | undefined => {
  const action = what.replaceAll(/\s+/gu, ' ').trim().toLowerCase();
  return ACTIONS.has(action) ? quoted(action) : undefined;
};

/** All functions of Drizzle that a schema can take, so that no table is called like one of them. */
export const FUNCTIONS =
  'sql relations bigint bigserial binary blob boolean char cidr customType date datetime decimal double doublePrecision float foreignKey halfvec index inet int integer interval json jsonb line longtext macaddr macaddr8 mediumint mediumtext mysqlEnum mysqlSchema mysqlTable numeric pgEnum pgSchema pgTable point primaryKey real serial smallint smallserial sparsevec sqliteTable bit text time timestamp tinyint tinytext unique uniqueIndex uuid varbinary varchar vector year AnyPgColumn AnyMySqlColumn AnySQLiteColumn'.split(
    ' ',
  );
