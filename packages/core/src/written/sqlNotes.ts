/** What SQL says beside its tables and columns, for people. */
import { said } from '../database/writeSql';
import { columnWords, hasClause } from './sqlClauses';
import { mappedPieces } from './sqlFacts';
import { spelled } from './sqlRenamed';
import type { Script } from './sqlScript';
import { nameAt, placedTokens, sameName, upper } from './sqlTokens';
import { withStatement, type Wanted } from './sqlWanted';

const noteAt = (path: string, kind: 'TABLE' | 'COLUMN', note: string, table: string) =>
  ({
    head: `COMMENT ON ${kind} ${path} IS ${said(note)}`,
    kind: 'remark',
    table,
    units: [],
    tail: '',
  }) as const;
/** What stands beside tables and columns, in statements of its own or behind the table. */
export function withNotes(script: Script, { tables, dialect }: Wanted): Script {
  if (dialect === 'sqlite') return script;
  return tables.reduce((all, table) => {
    const isOther = (table.was?.note ?? '') !== table.note;
    const columns = table.columns.filter((one) => (one.was?.note ?? '') !== one.note);
    if (!isOther && columns.length === 0) return all;
    const pathOf = (name?: string): string =>
      [...table.name.split('.'), ...(name === undefined ? [] : [name])]
        .map((one) => spelled(one, dialect))
        .join('.');
    const done = new Set<string | undefined>();
    const changed = mappedPieces(all, ({ part, raw }) => {
      if (part.kind !== 'remark' || !sameName(part.table, table.name)) return raw;
      const tokens = placedTokens(raw);
      const words = tokens.map(({ token }) => token);
      const isColumn = upper(words[2]) === 'COLUMN';
      const name = isColumn ? (nameAt(words, 3).name.split('.').at(-1) ?? '') : undefined;
      const own = isColumn ? columns.find((one) => sameName(one.name, name ?? '')) : table;
      if (own === undefined || (!isColumn && !isOther)) return raw;
      done.add(own.name);
      const text = tokens.at(-1);
      return own.note === '' || text === undefined
        ? undefined
        : `${raw.slice(0, text.start)}${said(own.note)}`;
    });
    if (dialect === 'mysql') {
      if (!isOther || done.has(table.name)) return changed;
      return {
        ...changed,
        parts: changed.parts.map((part) => {
          if (part.kind !== 'table' || part.table !== table.name) return part;
          const tail = part.tail.replace(/\s*,?\s*COMMENT\s*=?\s*'(?:[^']|'')*'/iu, '');
          return {
            ...part,
            tail: table.note === '' ? tail : `${tail} COMMENT=${said(table.note)}`,
          };
        }),
      };
    }
    const more = [
      ...(isOther && table.note !== '' && !done.has(table.name)
        ? [noteAt(pathOf(), 'TABLE', table.note, table.name)]
        : []),
      ...columns
        .filter(
          ({ name, note }) =>
            note !== '' && !done.has(name) && !isSaidInside(changed, table.name, name),
        )
        .map(({ name, note }) => noteAt(pathOf(name), 'COLUMN', note, table.name)),
    ];
    return more.reduce(withStatement, changed);
  }, script);
}
const isSaidInside = (script: Script, table: string, name: string): boolean => {
  let isSaid = false;
  mappedPieces(script, ({ part, raw, at, column }) => {
    if (part.table === table && column !== undefined && sameName(column, name))
      isSaid ||= hasClause(columnWords(raw, at), 'COMMENT');
    return raw;
  });
  return isSaid;
};
