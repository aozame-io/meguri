/** A migration as a file that asks for no kind of DB: what the tables were and are, and the code that moves the rows. */
import { databaseOf, type Diagram } from 'meguri/preact';

import { namedIn } from './codeRows';
import { numberOf } from './migrations';
import type { Migration, Values } from './store';
import type { Field } from './tables';
import { DOWN, UP } from './trial';
import { say } from './words';

const TYPES: Readonly<Record<Field['asks'], string>> = {
  text: 'text',
  long: 'text',
  name: 'text',
  number: 'number',
  date: 'date',
  time: 'datetime',
  yesNo: 'boolean',
  row: 'reference',
};
type Column = {
  readonly title: string;
  readonly type: string;
  /** As it is written in the drawing, such as `varchar(80)`. */
  readonly declared: string;
  readonly [detail: string]: unknown;
};
type Table = { readonly title: string; readonly columns: Readonly<Record<string, Column>> };
export type PlainTables = Readonly<Record<string, Table>>;

/** The names in a drawing by the ids of the tables and columns, which stay when something is renamed. */
const namesOf = (diagram: Diagram): Map<string, string> =>
  new Map(
    namedIn(diagram).flatMap(({ table, name, fields }) =>
      [{ field: table, name }, ...fields].map((one) => [one.field.id, one.name] as const),
    ),
  );
/** The tables by their names. With what they were called before, where there is a before. */
function plainTables(diagram: Diagram, before?: Diagram): PlainTables {
  const { tables, references } = databaseOf(diagram);
  const names = namesOf(diagram);
  const olds = before && namesOf(before);
  const from = (id: string) => {
    const old = olds?.get(id);
    return old === undefined ? {} : { from: old };
  };
  const refersFrom = (id: string) => {
    const found = references.find(({ columns }) => columns.includes(id));
    if (found === undefined) return {};
    const { to, columns, targets, onDelete, onUpdate } = found;
    const column = names.get(targets[columns.indexOf(id)] ?? '');
    return { refers: { table: names.get(to), column, onDelete, onUpdate } };
  };
  return Object.fromEntries(
    namedIn(diagram).map(({ table, name, fields }) => {
      const drawn = tables.find(({ id }) => id === table.id)?.columns ?? [];
      const columns = fields.map(({ field, name: column }) => {
        const {
          type = '',
          keys = [],
          standard = '',
        } = drawn.find(({ id }) => id === field.id) ?? {};
        const others = keys.filter((key) => !['PK', 'NN', 'UK', 'FK'].includes(key));
        const plain: Column = {
          ...from(field.id),
          title: field.title,
          type: TYPES[field.asks],
          declared: type,
          ...(field.isKey && { key: true }),
          ...(field.isRequired && { required: true }),
          ...(keys.includes('UK') && { unique: true }),
          // Unique together, and what it is looked up by
          ...(others.length > 0 && { groups: others }),
          ...(standard !== '' && { default: standard }),
          ...refersFrom(field.id),
        };
        return [column, plain] as const;
      });
      const plain = { ...from(table.id), title: table.title, columns: Object.fromEntries(columns) };
      return [name, plain] as const;
    }),
  );
}
/** What somebody said for the rows that needed it, by the names. */
function filledBy(after: Diagram, said: Values): Record<string, Values> {
  const all = namedIn(after).map(({ name, fields }) => {
    const own = fields.flatMap((one) => {
      const { [one.field.id]: value } = said;
      return value === undefined ? [] : [[one.name, value] as const];
    });
    return [name, Object.fromEntries(own)] as const;
  });
  return Object.fromEntries(all.filter(([, own]) => Object.keys(own).length > 0));
}
/** So deep stands a column: all, before, a table, its columns, and then one of them. */
const COLUMN = 4;
/** As JSON, with each column on one line. */
function written(value: object, level = 0): string {
  const all = Object.entries(value).filter(([, one]) => one !== undefined);
  const isShort = Array.isArray(value) || level >= COLUMN;
  if (isShort || !all.some(([, one]) => typeof one === 'object')) return JSON.stringify(value);
  const lines = all.map(([key, one]: [string, unknown]) => {
    const text =
      typeof one === 'object' && one !== null ? written(one, level + 1) : JSON.stringify(one);
    return `${'  '.repeat(level + 1)}${JSON.stringify(key)}: ${text},`;
  });
  return ['{', ...lines, `${'  '.repeat(level)}}`].join('\n');
}
const hasOwn = (code: string, name: string): boolean =>
  new RegExp(String.raw`^\s*(?:function|const|let|var)\s+${name}\b`, 'mu').test(code);

const HEAD = say(
  `// Rows are plain data here, { table: [{ column: value }] }, so any DB can take part.
// before / after: the tables. "from" is what a table or column was called; without it, it is new.
// filled: what was said for rows that had nothing fit for the new form.
// up(db, old): old has the rows of before. db has them in the form of after, with all values
// carried over by "from" and turned into the new type. down(db, old) is the same the other way.
// What is kept anew is what they return, or db.`,
  `// 行はただのデータ { テーブル: [{ 列: 値 }] } として扱うので、DB の種類を選びません。
// before / after：テーブルの形。from は前の名前で、無いものは新しく増えたものです。
// filled：新しい形に合う値が無かった行に、代わりに入れた値です。
// up(db, old)：old は前のデータ。db は after の形で、from をたどって値を写し、
// 新しい種類に直したものです。down(db, old) は、その逆向きです。
// 返したもの（返さなければ db）を、新しいデータとして保存します。`,
);

export function writePlain(migration: Migration, before: Diagram, after: Diagram): string {
  const { name, number, at, by, changes, said = {}, code = '' } = migration;
  const filled = filledBy(after, said);
  const told = {
    number,
    name,
    at,
    by,
    changes: changes.map(({ text }) => text),
    before: plainTables(before),
    after: plainTables(after, before),
    ...(Object.keys(filled).length > 0 && { filled }),
  };
  const ways = [UP, DOWN].filter((way) => hasOwn(code, way));
  return [
    `// ${numberOf(migration)} ${name.replaceAll(/\s+/gu, ' ')}`,
    HEAD,
    `export default ${written(told)};`,
    ...(ways.length > 0 ? ['', code.trim(), '', `export { ${ways.join(', ')} };`] : []),
    '',
  ].join('\n');
}
