/** The tables of a schema of Drizzle, as what SQL says of them. It is only read: nothing of it is ever run. */
import { DiagramError } from '../file/error';
import { leave, mark, markTogether, type Reading, type Table } from '../written/sqlKeys';
import type { SqlRead } from '../written/sqlRead';
import { sameName } from '../written/sqlTokens';
import { readColumn, type Leading, type Making } from './columns';
import { itemsOf, resultOf, settingsOf, stepsOf, type Node, type Told } from './nodes';
import { readRelations } from './relations';
import { namesIn } from './script';
import { entriesOf, textOf, valueOf, type Names } from './values';

/** The columns that `t.name` and the like stand for. Nothing when one of them is more than that. */
function columnsOf(told: Told, nodes: readonly Node[]): string[] | undefined {
  const found = nodes.map((node) => {
    const [, column, ...more] = stepsOf(node);
    // The order that an index has anyway
    const isPlain = more.every(({ name }) => name === 'asc');
    return isPlain && column?.args === undefined ? told.columns.get(column?.name ?? '') : undefined;
  });
  return found.length > 0 && found.every((one) => one !== undefined) ? found : undefined;
}
/** What `index('by_name').on(t.name)` and the like say of a table. */
function readExtra(
  names: Names,
  node: Node,
  told: Told,
  { reading: { left }, leading, self }: Making & { readonly self: string | undefined },
): void {
  const [first, ...more] = stepsOf(valueOf(names, node));
  if (first === undefined) {
    leave(left, 'other');
    return;
  }
  const word = first.name;
  const { table } = told;
  const settings = settingsOf(first.args?.[0]);
  if (word === 'primaryKey') {
    const listed = settings.get('columns');
    const columns = columnsOf(told, listed === undefined ? (first.args ?? []) : itemsOf(listed));
    if (columns === undefined) leave(left, word);
    else mark(table, columns, 'PK');
  } else if (word === 'foreignKey') {
    const own = columnsOf(told, itemsOf(settings.get('columns')));
    const targets = itemsOf(settings.get('foreignColumns'));
    const actionOf = (name: string): string | undefined =>
      textOf(more.find((step) => step.name === name)?.args?.[0])?.toUpperCase();
    const [onDelete, onUpdate] = [actionOf('onDelete'), actionOf('onUpdate')];
    if (own?.length === targets.length)
      leading.push({ from: told, own, targets, self, onDelete, onUpdate });
    else leave(left, word);
  } else if (['index', 'uniqueIndex', 'unique'].includes(word)) {
    const on = more.find(({ name }) => name === 'on' || name === 'using');
    const [way, ...rest] = on?.args ?? [];
    // The first thing that `using` is given is its method, but for that of MySQL
    const method = on?.name === 'using' ? textOf(way) : undefined;
    const isOther = method !== undefined && method !== 'btree';
    const columns = columnsOf(told, method === undefined ? (on?.args ?? []) : rest);
    if (columns === undefined || isOther || more.some(({ name }) => name === 'where'))
      leave(left, word);
    else markTogether(table, columns, word === 'index' ? 'IX' : 'UK');
  } else leave(left, word);
}

type Plan = {
  readonly name: string;
  readonly isSnaked: boolean;
  readonly columns: Node | undefined;
  readonly extra: Node | undefined;
};
/** `pgTable('users', …)`, `auth.table('users', …)` or what a file has its own function for. */
function planOf(names: Names, node: Node): Plan | undefined {
  const steps = stepsOf(node);
  const at = steps.findIndex(({ args }) => args !== undefined && args.length > 1);
  const { name: word = '', args = [] } = steps[at] ?? {};
  const before = steps[at - 1];
  const own = textOf(valueOf(names, args[0]));
  if (own === undefined) return undefined;
  const [, columns, extra] = args;
  const plan = { name: own, columns, extra };
  const maker = names.get(word === 'withRLS' ? (before?.name ?? '') : word);
  const [creator] = stepsOf(maker);
  if (creator?.name.endsWith('TableCreator') === true) {
    const [rename, casing] = creator.args ?? [];
    const result = resultOf(rename);
    const parts = result?.kind === 'template' ? result.parts : undefined;
    const isSnaked = textOf(casing) === 'snake_case';
    return { ...plan, isSnaked, name: parts?.length === 2 ? parts.join(own) : own };
  }
  if (word === 'table' && before !== undefined) {
    if (before.name === 'snakeCase' || before.name === 'camelCase')
      return { ...plan, isSnaked: before.name === 'snakeCase' };
    // `snakeCase.schema('auth')` as well
    const made = before.args === undefined ? stepsOf(names.get(before.name)) : steps.slice(0, at);
    const schema = textOf(made.at(-1)?.args?.[0]);
    const isSnaked = made[0]?.name === 'snakeCase';
    return schema === undefined ? undefined : { ...plan, isSnaked, name: `${schema}.${own}` };
  }
  return /^[a-z\d]+Table$/u.test(word) ||
    (word === 'withRLS' && before?.name.endsWith('Table') === true)
    ? { ...plan, isSnaked: false }
    : undefined;
}

/** What a file has beside its tables that finds no place in their drawing. */
const ASIDE = /(?:Enum|View|Sequence|Policy|Role)$/u;

export function readDrizzle(text: string): SqlRead {
  const entries = namesIn(text);
  const names: Names = new Map(entries.map(({ key, value }) => [key, value]));
  const reading: Reading = { references: [], left: new Map() };
  const { references, left } = reading;
  const leading: Leading[] = [];
  const told = new Map<string, Told>();
  entries.forEach(({ key, value, note }) => {
    const plan = planOf(names, value);
    if (plan === undefined) {
      const { name = '', args } = stepsOf(value).at(-1) ?? {};
      const word = stepsOf(value).find((step) => ASIDE.test(step.name))?.name ?? name;
      if (args !== undefined && ASIDE.test(word)) leave(left, word);
      return;
    }
    const table: Table = { name: plan.name, columns: [], ...(note === undefined ? {} : { note }) };
    const one: Told = { table, columns: new Map() };
    const making = { reading, leading, isSnaked: plan.isSnaked };
    told.set(key, one);
    entriesOf(names, resultOf(plan.columns)).forEach((entry) => {
      readColumn(names, entry, one, making);
    });
    const { extra } = plan;
    const self = extra?.kind === 'function' ? extra.params[0] : undefined;
    const result = valueOf(names, resultOf(extra));
    const extras =
      result?.kind === 'record' ? result.entries.map((entry) => entry.value) : itemsOf(result);
    extras.forEach((node) => {
      readExtra(names, node, one, { ...making, self });
    });
  });
  const tables = [...told.values()].map(({ table }) => table);
  if (tables.length === 0) throw new DiagramError('there is no table in the schema');

  leading.forEach(({ from, own, targets, self, onDelete, onUpdate }) => {
    const { name = '' } = stepsOf(targets[0])[0] ?? {};
    const to = name === self ? from : told.get(name);
    const columns = to === undefined ? undefined : columnsOf(to, targets);
    if (to === undefined || columns === undefined) leave(left, 'references');
    else {
      const [child, parent] = [from.table.name, to.table.name];
      references.push({
        from: child,
        to: parent,
        columns: own,
        targets: columns,
        onDelete,
        onUpdate,
      });
      mark(from.table, own, 'FK');
    }
  });
  readRelations(entries, { tables: told, reading });
  const find = (name: string): Table | undefined => tables.find((one) => sameName(one.name, name));
  return { ...reading, tables, find };
}
