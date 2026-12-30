/** The tables of a page as a schema of Drizzle, in TypeScript. */
import type { ThingId } from '../brands';
import {
  has,
  type Column,
  type Database,
  type DataTable,
  type Reference,
} from '../database/tables';
import { typeIn, type Dialect } from '../database/types';
import { groupsIn, wordsFor } from '../database/writeSql';
import { camelCased, RESERVED } from './names';
import { ANY_COLUMN, CORES, speaking } from './speech';
import { actionOf, FUNCTIONS, keyed, naming, quoted, remark } from './spelling';

/** What the third part of a table calls it. */
const SELF = 't';
const actionsOf = ({ onDelete, onUpdate }: Reference) => [
  ['onDelete', actionOf(onDelete)] as const,
  ['onUpdate', actionOf(onUpdate)] as const,
];

function schemaOf(database: Database, dialect: Dialect): string {
  const { made, known, indexes, columns } = wordsFor(dialect, database);
  const core = CORES[dialect];
  const nameFree = naming([...FUNCTIONS, ...RESERVED, SELF]);
  const speech = speaking(dialect, nameFree);
  const { take, taken, ofRoot, own, schemas } = speech;
  const partsOf = ({ name }: DataTable): { schema: string | undefined; bare: string } => {
    const at = name.lastIndexOf('.');
    const schema = at === -1 ? undefined : name.slice(0, at);
    // The one that is there anyway may not be named
    if (schema === undefined || (dialect === 'postgres' && schema === 'public'))
      return { schema: undefined, bare: name.slice(at + 1) };
    return dialect === 'sqlite'
      ? { schema: undefined, bare: name.replaceAll('.', '_') }
      : { schema, bare: name.slice(at + 1) };
  };
  const tableNames = new Map(
    made.map((table) => {
      const { schema, bare } = partsOf(table);
      const long = schema === undefined ? [] : [camelCased(`${schema}_${bare}`)];
      const name = camelCased(bare);
      return [table.id, nameFree(name, ...long, `${name}Table`)];
    }),
  );
  made.forEach((table) => {
    const { schema } = partsOf(table);
    if (schema !== undefined) speech.schemaFor(schema);
  });
  const keys = new Map(
    made.flatMap((table) => {
      const free = naming();
      return table.columns
        .filter(({ name }) => name !== '')
        .map((one): [ThingId, string] => [one.id, free(camelCased(one.name))]);
    }),
  );
  const field = (owner: string, id: ThingId): string => {
    const key = keys.get(id) ?? '';
    return keyed(key) === key ? `${owner}.${key}` : `${owner}[${keyed(key)}]`;
  };
  const fields = (owner: string, ids: readonly ThingId[]): string =>
    ids.map((id) => field(owner, id)).join(', ');

  const order = new Map(made.map(({ id }, i) => [id, i]));
  /** A table that is not there yet, or that is only now made, has a type that TypeScript cannot find out by itself. */
  const isLater = ({ from, to }: Reference): boolean =>
    (order.get(to) ?? 0) >= (order.get(from) ?? 0);
  const anyColumn = (): string => take(ANY_COLUMN[dialect]);
  const referred = (one: Reference): string => {
    const [target] = one.targets;
    if (target === undefined) return '';
    const actions = actionsOf(one).flatMap(([name, action]) =>
      action === undefined ? [] : [`${name}: ${action}`],
    );
    const type = isLater(one) ? `: ${anyColumn()}` : '';
    const to = field(tableNames.get(one.to) ?? '', target);
    return `.references(()${type} => ${to}${actions.length === 0 ? '' : `, { ${actions.join(', ')} }`})`;
  };

  const columnText = (table: DataTable, column: Column, isMain: boolean): string => {
    const { callee, settings, more, value, main } = speech.columnOf(partsOf(table).bare, column);
    const isKey = has(column, 'PK');
    const inside = [quoted(column.name), ...(settings === undefined ? [] : [settings])];
    return [
      `${callee}(${inside.join(', ')})${more}`,
      isKey && isMain ? main : '',
      // In a key of several columns, only this tells TypeScript that each is there
      (has(column, 'NN') && !isKey) || (isKey && !isMain) ? '.notNull()' : '',
      value,
      has(column, 'UK') ? '.unique()' : '',
      ...known
        .filter((one) => one.columns.length === 1 && one.columns[0] === column.id)
        .map(referred),
    ].join('');
  };
  const extrasOf = (table: DataTable): string[] => {
    const all = table.columns.filter(({ name }) => name !== '');
    const main = all.filter((one) => has(one, 'PK')).map(({ id }) => id);
    const together = known.filter(
      ({ from, columns: some }) => from === table.id && some.length > 1,
    );
    return [
      ...(main.length < 2 ? [] : [`${take('primaryKey')}({ columns: [${fields(SELF, main)}] })`]),
      ...groupsIn(all, 'UK')
        .filter(({ key }) => key !== 'UK')
        .map(({ ids }) => `${take('unique')}().on(${fields(SELF, ids)})`),
      ...together.map((one) => {
        const owner = one.to === table.id ? SELF : (tableNames.get(one.to) ?? '');
        const actions = actionsOf(one).map(([name, action]) =>
          action === undefined ? '' : `.${name}(${action})`,
        );
        return `${take('foreignKey')}({ columns: [${fields(SELF, one.columns)}], foreignColumns: [${fields(owner, one.targets)}] })${actions.join('')}`;
      }),
      ...indexes
        .filter((one) => one.table === table)
        .map(
          ({ ids, name }) => `${take('index')}(${quoted(name)}).on(${ids.map(indexed).join(', ')})`,
        ),
    ];
  };
  /** MySQL takes only the beginning of a long text into an index. */
  const indexed = (id: ThingId): string => {
    const column = columns.get(id);
    const isLong =
      dialect === 'mysql' &&
      column !== undefined &&
      /^(?:tiny|medium|long)?(?:text|blob)/iu.test(typeIn(dialect, column).type);
    if (!isLong) return field(SELF, id);
    ofRoot.add('sql');
    return `sql\`\${${field(SELF, id)}}(255)\``;
  };
  const tableText = (table: DataTable): string => {
    const { schema, bare } = partsOf(table);
    const all = table.columns.filter(({ name }) => name !== '');
    const isAlone = all.filter((one) => has(one, 'PK')).length === 1;
    const lines = all.map(
      (one) =>
        `${remark(one.note, '  ')}  ${keyed(keys.get(one.id) ?? '')}: ${columnText(table, one, isAlone)},\n`,
    );
    const maker = schema === undefined ? take(`${core}Table`) : `${speech.schemaFor(schema)}.table`;
    const extras = extrasOf(table).map((one) => `  ${one},\n`);
    const end = extras.length === 0 ? '' : `, (${SELF}) => [\n${extras.join('')}]`;
    return `${remark(table.note)}export const ${tableNames.get(table.id) ?? ''} = ${maker}(${quoted(bare)}, {\n${lines.join('')}}${end});`;
  };

  const tables = made.map(tableText);
  const named = [...taken]
    .toSorted((a, b) => a.localeCompare(b, 'en'))
    .map((name) => (name.startsWith('Any') ? `type ${name}` : name));
  const line = `import { ${named.join(', ')} } from 'drizzle-orm/${core}-core';`;
  return [
    [
      ...(ofRoot.has('sql') ? ["import { sql } from 'drizzle-orm';"] : []),
      line.length <= 100
        ? line
        : `import {\n${named.map((name) => `  ${name},\n`).join('')}} from 'drizzle-orm/${core}-core';`,
    ].join('\n'),
    ...(schemas.size === 0 ? [] : [[...schemas.values()].map(({ text }) => text).join('\n')]),
    ...(own.size === 0 ? [] : [[...own.values()].map(({ text }) => text).join('\n')]),
    ...tables,
  ].join('\n\n');
}
/**
 * The tables as a schema of [Drizzle](https://orm.drizzle.team) in TypeScript, with their keys, and with the notes as comments. It is
 * as version 0.45 and 1.0 both read it, and makes the same database as the SQL of `writeSql`.
 */
export const drizzleOf = (database: Database, dialect: Dialect): string =>
  `${schemaOf(database, dialect)}\n`;
