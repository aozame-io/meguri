/** Keys, indexes and references of SQL, as the drawing has them now. Each stays where and how it was written while it holds. */
import type { Dialect } from '../database/types';
import { columnWords, hasClause, withClause, withoutClause } from './sqlClauses';
import { factOf, mappedPieces, referenceIn, columnsIn, type Fact, type Piece } from './sqlFacts';
import { spelled } from './sqlRenamed';
import { tableNamed, tablesIn, type Script } from './sqlScript';
import { inBrackets, after, placedTokens, nameAt, sameName, upper } from './sqlTokens';
import { withStatement, type Wanted, type WantedReference, type WantedTable } from './sqlWanted';

const listKey = (names: readonly string[]): string =>
  JSON.stringify(names.map((name) => name.toLowerCase()));
export const setKey = (names: readonly string[]): string => listKey(names.toSorted());

/** How tables and columns are written where the text makes them. */
function writing(script: Script, dialect: Dialect) {
  const known = new Map<string, ReadonlyMap<string, string>>();
  /** By their names in small letters. Asked for when there is something to write, which is seldom. */
  const columnsOf = (of: string): ReadonlyMap<string, string> => {
    const columns = new Map<string, string>();
    const note = ({ raw, at, column }: Piece): string => {
      const token = column === undefined ? undefined : placedTokens(raw)[at]?.token;
      const name = column?.toLowerCase() ?? '';
      if (token !== undefined && !columns.has(name)) columns.set(name, token);
      return raw;
    };
    mappedPieces(script, note, (one) => sameName(one, of));
    known.set(of, columns);
    return columns;
  };
  const table = (name: string): string => {
    const head = script.parts.find((one) => one.kind === 'table' && one.table === name)?.head ?? '';
    const tokens = placedTokens(head);
    const words = tokens.map(({ token }) => token);
    const at = words.findIndex(
      (_, i) => i >= after(words, 'TABLE') && nameAt(words, i).name === name,
    );
    const end = tokens[nameAt(words, at).end - 1]?.end;
    return at === -1 ? spelled(name, dialect) : head.slice(tokens[at]?.start, end);
  };
  const list = (of: string, names: readonly string[]): string => {
    const columns = known.get(of) ?? columnsOf(of);
    return names
      .map((name) => columns.get(name.toLowerCase()) ?? spelled(name, dialect))
      .join(', ');
  };
  return { table, list };
}

/** With one more entry behind all of a table. */
function withEntry(script: Script, table: string, raw: string): Script {
  return {
    ...script,
    parts: script.parts.map((part) => {
      if (part.kind !== 'table' || part.table !== table) return part;
      const [first = '\n  ', second] = part.units.map(({ gap }) => /\s*$/u.exec(gap)?.[0] ?? '');
      const gap = second ?? (first.includes('\n') ? first : ' ');
      return { ...part, units: [...part.units, { gap, raw, pre: '', remark: '' }] };
    }),
  };
}
const isOf =
  (table: string) =>
  (one: string): boolean =>
    one === table;
/** With a word more at a column, where the text makes it. */
const withWord = (script: Script, table: string, name: string, word: string): Script =>
  mappedPieces(
    script,
    ({ part, raw, at, column }) => {
      const isIt = part.table === table && column !== undefined && sameName(column, name);
      const isMade = part.kind === 'table' || upper(placedTokens(raw)[0]?.token) === 'ADD';
      if (!isIt || !isMade) return raw;
      const words = columnWords(raw, at);
      return withClause(words, word, word === 'PRIMARY KEY').raw;
    },
    isOf(table),
  );

function withMain(
  script: Script,
  table: WantedTable,
  list: (names: readonly string[]) => string,
): Script {
  const names = columnsIn(script, table.name);
  const inline: string[] = [];
  const entries: string[] = [];
  const isKey = (piece: Piece): Fact | undefined => {
    const fact = piece.part.table === table.name ? factOf(piece, names) : undefined;
    return fact?.kind === 'PK' ? fact : undefined;
  };
  const isOwn = ({ part, raw, at, column }: Piece): boolean =>
    part.table === table.name &&
    column !== undefined &&
    hasClause(columnWords(raw, at), 'PRIMARY KEY');
  mappedPieces(
    script,
    (piece) => {
      if (isOwn(piece)) inline.push(piece.column ?? '');
      entries.push(...(isKey(piece)?.columns ?? []));
      return piece.raw;
    },
    isOf(table.name),
  );
  if (setKey([...inline, ...entries]) === setKey(table.main)) return script;
  let isDone = table.main.length === 0;
  const cleared = mappedPieces(
    script,
    (piece) => {
      if (isOwn(piece)) return withoutClause(columnWords(piece.raw, piece.at), 'PRIMARY KEY').raw;
      if (isKey(piece) === undefined) return piece.raw;
      if (isDone) return undefined;
      isDone = true;
      const tokens = placedTokens(piece.raw);
      const words = tokens.map(({ token }) => token);
      const open = words.indexOf('(', after(words, 'PRIMARY', 'KEY'));
      const { end } = inBrackets(words, open);
      return `${piece.raw.slice(0, tokens[open]?.end)}${list(table.main)}${piece.raw.slice(tokens[end - 1]?.start)}`;
    },
    isOf(table.name),
  );
  const [only, ...more] = table.main;
  if (isDone || only === undefined) return cleared;
  return more.length === 0
    ? withWord(cleared, table.name, only, 'PRIMARY KEY')
    : withEntry(cleared, table.name, `PRIMARY KEY (${list(table.main)})`);
}

/** Those that are still to come. One of a single column can be said more than once. */
export function counted(all: readonly (readonly string[])[]) {
  const left = new Map(
    [...Map.groupBy(all, listKey)].map(([key, same]) => [
      key,
      { names: same[0] ?? [], count: same.length },
    ]),
  );
  const told = new Set<string>();
  return {
    take(names: readonly string[]): boolean {
      const key = listKey(names);
      const one = left.get(key);
      if (one === undefined || (names.length > 1 && one.count === 0)) return false;
      told.add(key);
      one.count = names.length > 1 ? one.count - 1 : 0;
      return true;
    },
    left: (): (readonly string[])[] =>
      [...left.values()].flatMap(({ names, count }) => Array.from({ length: count }, () => names)),
  };
}

function withIndexes(
  script: Script,
  table: WantedTable,
  list: (names: readonly string[]) => string,
  dialect: Dialect,
): Script {
  const names = columnsIn(script, table.name);
  const [unique, indexes] = [counted(table.unique), counted(table.indexes)];
  const kept = mappedPieces(
    script,
    (piece) => {
      const { raw, at, column } = piece;
      if (column !== undefined) {
        const words = columnWords(raw, at);
        return hasClause(words, 'UNIQUE') && !unique.take([column])
          ? withoutClause(words, 'UNIQUE').raw
          : raw;
      }
      const fact = factOf(piece, names);
      if (fact?.kind === 'UK') return unique.take(fact.columns) ? raw : undefined;
      if (fact?.kind === 'IX') return indexes.take(fact.columns) ? raw : undefined;
      return raw;
    },
    isOf(table.name),
  );
  const keyed = unique.left().reduce((all, own) => {
    const [only = '', ...more] = own;
    return more.length === 0
      ? withWord(all, table.name, only, 'UNIQUE')
      : withEntry(all, table.name, `UNIQUE (${list(own)})`);
  }, kept);
  const { table: tableSaid } = writing(script, dialect);
  return indexes.left().reduce((all, own) => {
    const head = `CREATE INDEX ${spelled(freeIndex(all, table.name, own), dialect)} ON ${tableSaid(table.name)} (${own
      .map((name) => `${list([name])}${isLong(table, name, dialect) ? '(255)' : ''}`)
      .join(', ')})`;
    return withStatement(all, { kind: 'index', table: table.name, head, units: [], tail: '' });
  }, keyed);
}
/** MySQL takes only the beginning of a long text into an index. */
const isLong = ({ columns }: WantedTable, name: string, dialect: Dialect): boolean =>
  dialect === 'mysql' &&
  columns.some(
    (one) => one.name === name && /^(?:tiny|medium|long)?(?:text|blob)/iu.test(one.type),
  );
function freeIndex({ parts }: Script, table: string, names: readonly string[]): string {
  const taken = new Set(
    parts.flatMap(({ head }) => placedTokens(head).map(({ token }) => token.toLowerCase())),
  );
  const whole = [table, ...names].join('_').replaceAll('.', '_').slice(0, 50);
  const all = ['', ...Array.from({ length: parts.length }, (_, i) => `_${String(i + 2)}`)].map(
    (more) => `${whole}${more}_idx`,
  );
  return all.find((one) => !taken.has(one.toLowerCase())) ?? whole;
}

export const ends = ({
  from,
  to,
  columns,
  targets,
}: Omit<WantedReference, 'onDelete' | 'onUpdate'>): string =>
  listKey([from, to, ...columns.map((name, i) => `${name} > ${targets[i] ?? ''}`).toSorted()]);
const actions = ({ onDelete, onUpdate }: Pick<WantedReference, 'onDelete' | 'onUpdate'>): string =>
  `${onDelete === undefined ? '' : ` ON DELETE ${onDelete}`}${onUpdate === undefined ? '' : ` ON UPDATE ${onUpdate}`}`;
/** A reference that does something else now when the other row goes. */
function withActions(raw: string, wanted: WantedReference): string {
  const bare = raw.replaceAll(
    /\s+ON\s+(?:DELETE|UPDATE)\s+(?:SET\s+\w+|NO\s+ACTION|CASCADE|RESTRICT)/giu,
    '',
  );
  const tokens = placedTokens(bare);
  const words = tokens.map(({ token }) => token);
  const { end } = nameAt(words, after(words, 'REFERENCES'));
  const past = words[end] === '(' ? inBrackets(words, end).end : end;
  const at = tokens[past - 1]?.end ?? bare.length;
  return `${bare.slice(0, at)}${actions(wanted)}${bare.slice(at)}`;
}
function withReferences(script: Script, { tables, references, dialect }: Wanted): Script {
  const known = tablesIn(script);
  const mainOf = (name: string): readonly string[] =>
    tables.find((one) => one.name === name)?.main ?? [];
  const left = [...references];
  /** What becomes of one that the text has: it stays, does something else, or goes. */
  const next = (
    raw: string,
    from: string,
    columns: readonly string[],
    found: NonNullable<Fact['reference']>,
  ): string | undefined => {
    const to = tableNamed(known, found.to);
    // It leads to a table that is not in the text
    if (to === undefined) return raw;
    const own = {
      from: tableNamed(known, from) ?? from,
      to,
      columns,
      targets: found.targets.length === 0 ? mainOf(to) : found.targets,
    };
    const same = left.filter((one) => ends(one) === ends(own));
    const wanted = same.find((one) => actions(one) === actions(found)) ?? same[0];
    if (wanted === undefined) return undefined;
    left.splice(left.indexOf(wanted), 1);
    return actions(wanted) === actions(found) ? raw : withActions(raw, wanted);
  };
  const kept = mappedPieces(script, (piece) => {
    const { part, raw, at, column } = piece;
    if (column !== undefined) {
      const found = referenceIn(piece);
      if (found === undefined) return raw;
      return (
        next(raw, part.table, [column], found) ??
        withoutClause(columnWords(raw, at), 'REFERENCES').raw
      );
    }
    const fact = factOf(piece, []);
    return fact?.reference === undefined
      ? raw
      : next(raw, part.table, fact.columns, fact.reference);
  });
  const order = tablesIn(kept);
  const { table, list } = writing(kept, dialect);
  return left.reduce((all, one) => {
    const { from, to, columns, targets } = one;
    const text = `FOREIGN KEY (${list(from, columns)}) REFERENCES ${table(to)} (${list(to, targets)})${actions(one)}`;
    // Only SQLite lets a table refer to one that is not yet there
    if (dialect === 'sqlite' || order.indexOf(to) <= order.indexOf(from))
      return withEntry(all, from, text);
    const unit = { gap: ' ', raw: `ADD ${text}`, pre: '', remark: '' };
    return withStatement(all, {
      kind: 'alter',
      table: from,
      head: `ALTER TABLE ${table(from)}`,
      units: [unit],
      tail: '',
    });
  }, kept);
}

export function mendedKeys(script: Script, wanted: Wanted): Script {
  const { tables, dialect } = wanted;
  const keyed = tables.reduce((all, table) => {
    const list = (names: readonly string[]): string =>
      writing(all, dialect).list(table.name, names);
    return withIndexes(withMain(all, table, list), table, list, dialect);
  }, script);
  return withReferences(keyed, wanted);
}
