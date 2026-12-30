/** The columns of a table of Drizzle: `integer('id').notNull()`. */
import { COUNTS_UP, type ColumnKey } from '../database/row';
import { said as quoted } from '../database/writeSql';
import { leave, type Column, type Reading, type Reference } from '../written/sqlKeys';
import { sqlTypeOf, type Settings } from './columnTypes';
import { snakeCased } from './names';
import { itemsOf, resultOf, settingsOf, stepsOf, type Entry, type Node, type Told } from './nodes';
import { listLiteral, literal, textOf, valueOf, type Names } from './values';

/** `.defaultNow()` and the like, by the type of the column. */
const NOW: Readonly<Record<string, string>> = {
  integer: "(cast((julianday('now') - 2440587.5)*86400000 as integer))",
  date: 'now()',
};
/** Words that only the program knows, or that say nothing of the database. */
const QUIET = new Set(['$type', 'enableRLS', 'as']);
const COUNTING = new Set([
  'autoincrement',
  'identity',
  'generatedAlwaysAsIdentity',
  'generatedByDefaultAsIdentity',
]);
/** `{ onDelete: 'set null' }` */
const actionIn = (settings: Settings, name: string): string | undefined =>
  textOf(settings.get(name))?.toUpperCase();

/** A reference by the names that the file has. What they are in the database is known after all tables are read. */
export type Leading = Omit<Reference, 'from' | 'to' | 'columns' | 'targets'> & {
  readonly from: Told;
  readonly own: readonly string[];
  /** The columns, as `users.id`. */
  readonly targets: readonly Node[];
  /** What the function calls its own table. */
  readonly self?: string | undefined;
};

/** The types that the file makes: `pgEnum('role', …)` and `customType({ dataType: () => 'citext' })`. */
export function ownTypeIn(names: Names, builder: string): string | undefined {
  const made = names.get(builder);
  const [step] = stepsOf(made).slice(-1);
  if (step?.args === undefined) return undefined;
  const [first] = step.args;
  if (step.name.endsWith('Enum') || step.name === 'enum') return textOf(first) ?? builder;
  if (step.name !== 'customType') return undefined;
  return textOf(resultOf(settingsOf(valueOf(names, first)).get('dataType'))) ?? snakeCased(builder);
}

export function readColumn(
  names: Names,
  { key, value, note }: Entry,
  told: Told,
  { reading, leading, isSnaked }: Making,
): Column[] {
  const { left } = reading;
  // A chain can begin with a name for one that is written elsewhere: `...`, `id: uuid().primaryKey()`, `at: at('at')`
  const steps = stepsOf(valueOf(names, value));
  const at = steps.findIndex(({ args }) => args !== undefined);
  const builder = steps[at];
  if (builder?.args === undefined) {
    leave(left, key);
    return [];
  }
  const [first, second] = builder.args;
  const own = textOf(first);
  const setting = valueOf(names, own === undefined ? first : second);
  const name = own ?? (isSnaked ? snakeCased(key) : key);
  const keys = new Set<ColumnKey>();
  const listed = itemsOf(setting).map((one) => textOf(one));
  const isEnum = builder.name.endsWith('Enum') && setting?.kind === 'list';
  const settings = settingsOf(setting);
  let type =
    ownTypeIn(names, builder.name) ??
    (isEnum
      ? `enum(${listed.map((one) => quoted(one ?? '')).join(', ')})`
      : sqlTypeOf(builder.name, settings));
  let standard: string | undefined;
  steps.slice(at + 1).forEach(({ name: word, args = [] }) => {
    const [given, more] = args;
    if (word === 'notNull') keys.add('NN');
    else if (word === 'primaryKey') {
      keys.add('PK');
      if (stepsOf(settingsOf(given).get('autoIncrement'))[0]?.name === 'true') standard = COUNTS_UP;
    } else if (word === 'unique') keys.add('UK');
    else if (word === 'array')
      type += textOf(given) ?? `[${given?.kind === 'number' ? given.text : ''}]`;
    else if (COUNTING.has(word)) standard = COUNTS_UP;
    else if (word === 'defaultNow') standard = NOW[builder.name] ?? 'now()';
    else if (word === 'defaultRandom') standard = 'gen_random_uuid()';
    else if (word === 'default') {
      const known = valueOf(names, given);
      const found =
        known === undefined ? undefined : type.endsWith(']') ? listLiteral(known) : literal(known);
      if (found === undefined) leave(left, 'default');
      else if (found !== 'null') standard = found.replaceAll(/\s+/gu, ' ');
    } else if (word === 'references') {
      const to = resultOf(given);
      const actions = settingsOf(valueOf(names, more));
      if (to === undefined) leave(left, 'references');
      else
        leading.push({
          from: told,
          own: [name],
          targets: [to],
          onDelete: actionIn(actions, 'onDelete'),
          onUpdate: actionIn(actions, 'onUpdate'),
        });
    } else if (!QUIET.has(word)) leave(left, word);
  });
  const column: Column = {
    name,
    type,
    keys,
    ...(standard === undefined ? {} : { standard }),
    ...(note === undefined ? {} : { note }),
  };
  told.table.columns.push(column);
  told.columns.set(key, name);
  return [column];
}

export type Making = {
  readonly reading: Reading;
  readonly leading: Leading[];
  /** Whether a column without a name of its own is called as in `snake_case`. */
  readonly isSnaked: boolean;
};
