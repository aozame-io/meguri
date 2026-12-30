/** The tables of a schema of Drizzle, as what SQL says of them. It is only read: nothing of it is ever run. */
import { DiagramError } from '../file/error';
import { leave, mark, markTogether, type Reading, type Table } from '../written/sqlKeys';
import type { SqlRead } from '../written/sqlRead';
import { sameName } from '../written/sqlTokens';
import { readColumn, type Leading } from './columns';
import { columnsOf, extraIn } from './extras';
import { itemsOf, resultOf, stepsOf, type Entry, type Node, type Step, type Told } from './nodes';
import { readRelations } from './relations';
import { namesIn } from './script';
import { entriesOf, textOf, valueOf, type Names } from './values';

type Plan = {
  readonly name: string;
  /** The call that makes the table, and all of it with what stands around that. */
  readonly step: Step;
  readonly call: Node;
  /** What is put around the name that stands there, and the schema that the call is of. */
  readonly around?: readonly [string, string] | undefined;
  readonly schema?: string | undefined;
  readonly isSnaked: boolean;
  readonly columns: Node | undefined;
  readonly extra: Node | undefined;
};
/** `pgTable('users', …)`, `auth.table('users', …)` or what a file has its own function for. */
function planOf(names: Names, node: Node): Plan | undefined {
  const steps = stepsOf(node);
  const at = steps.findIndex(({ args }) => args !== undefined && args.length > 1);
  const step = steps[at];
  if (step === undefined) return undefined;
  const { name: word, args = [] } = step;
  const before = steps[at - 1];
  const own = textOf(valueOf(names, args[0]));
  if (own === undefined) return undefined;
  const [, columns, extra] = args;
  const plan = { name: own, columns, extra, step, call: node };
  // `auth.table(…)` is that of a schema, whatever else the file calls so
  const maker = names.get(
    word === 'withRLS' ? (before?.name ?? '') : before === undefined ? word : '',
  );
  const [creator] = stepsOf(maker);
  if (creator?.name.endsWith('TableCreator') === true) {
    const [rename, casing] = creator.args ?? [];
    const result = resultOf(rename);
    const parts = result?.kind === 'template' ? result.parts : undefined;
    const isSnaked = textOf(casing) === 'snake_case';
    const [front, back] = parts ?? [];
    return parts?.length === 2 && front !== undefined && back !== undefined
      ? { ...plan, isSnaked, name: front + own + back, around: [front, back] }
      : { ...plan, isSnaked };
  }
  if (word === 'table' && before !== undefined) {
    if (before.name === 'snakeCase' || before.name === 'camelCase')
      return { ...plan, isSnaked: before.name === 'snakeCase' };
    // `snakeCase.schema('auth')` as well
    const made = before.args === undefined ? stepsOf(names.get(before.name)) : steps.slice(0, at);
    const schema = textOf(made.at(-1)?.args?.[0]);
    const isSnaked = made[0]?.name === 'snakeCase';
    return schema === undefined
      ? undefined
      : { ...plan, isSnaked, name: `${schema}.${own}`, schema };
  }
  return /^[a-z\d]+Table$/u.test(word) ||
    (word === 'withRLS' && before?.name.endsWith('Table') === true)
    ? { ...plan, isSnaked: false }
    : undefined;
}

/** What a file has beside its tables that finds no place in their drawing. */
const ASIDE = /(?:Enum|View|Sequence|Policy|Role)$/u;

/** A table, with the places in the file that say it. */
export type ReadTable = Told & {
  /** What the file calls it. */
  readonly key: string;
  readonly plan: Plan;
  readonly statement: Entry;
  /** What the third part calls the table, and what is listed there. */
  readonly self: string | undefined;
  readonly extras: Node | undefined;
};
export type Parsed = {
  readonly text: string;
  readonly entries: readonly Entry[];
  readonly names: Names;
  readonly tables: readonly ReadTable[];
  readonly reading: Reading;
};
export const extrasIn = (extras: Node | undefined): readonly Node[] =>
  extras?.kind === 'record' ? extras.entries.map(({ value }) => value) : itemsOf(extras);

/** All that a file says of tables, which can be nothing. */
export function parsed(text: string): Parsed {
  const entries = namesIn(text);
  const names: Names = new Map(entries.map(({ key, value }) => [key, value]));
  const reading: Reading = { references: [], left: new Map() };
  const { references, left } = reading;
  const leading: Leading[] = [];
  const told = new Map<string, ReadTable>();
  entries.forEach((statement) => {
    const { key, value, note } = statement;
    const plan = planOf(names, value);
    if (plan === undefined) {
      const { name = '', args } = stepsOf(value).at(-1) ?? {};
      const word = stepsOf(value).find((step) => ASIDE.test(step.name))?.name ?? name;
      if (args !== undefined && ASIDE.test(word)) leave(left, word);
      return;
    }
    const table: Table = { name: plan.name, columns: [], ...(note === undefined ? {} : { note }) };
    const { extra } = plan;
    const self = extra?.kind === 'function' ? extra.params[0] : undefined;
    const extras = valueOf(names, resultOf(extra));
    const one: ReadTable = { table, columns: new Map(), key, plan, statement, self, extras };
    const making = { reading, leading, isSnaked: plan.isSnaked };
    told.set(key, one);
    entriesOf(names, resultOf(plan.columns)).forEach((entry) => {
      readColumn(names, entry, one, making);
    });
    extrasIn(extras).forEach((node) => {
      const fact = extraIn(names, node, one);
      if (fact.kind === 'other') leave(left, fact.word);
      else if (fact.kind === 'FK') leading.push({ ...fact, from: one, self });
      else if (fact.kind === 'PK') mark(table, fact.columns, 'PK');
      else markTogether(table, fact.columns, fact.kind);
    });
  });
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
  return { text, entries, names, tables: [...told.values()], reading };
}
export function readDrizzle(text: string): SqlRead {
  const { tables: told, reading } = parsed(text);
  const tables = told.map(({ table }) => table);
  if (tables.length === 0) throw new DiagramError('there is no table in the schema');
  const find = (name: string): Table | undefined => tables.find((one) => sameName(one.name, name));
  return { ...reading, tables, find };
}
