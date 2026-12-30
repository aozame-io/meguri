/** What is not yet right in a design for DynamoDB. */
import type { ThingId } from '../brands';
import {
  attributeIn,
  keyType,
  mainOf,
  saidBy,
  type Design,
  type Item,
  type Read,
  type Table,
} from './design';
import { answersTo, keysIn, numbersInText, unknownFields, type Answer, type Cost } from './plan';

export type DynamoProblem = {
  readonly kind:
    /** A row that cannot be read. */
    | 'unread'
    /** DynamoDB takes no such name for a table or an index. */
    | 'badName'
    | 'sameName'
    | 'noKey'
    /** A key with more parts than it can have, or without the one it needs. */
    | 'keyParts'
    /** More indexes than a table can have. */
    | 'tooMany'
    /** A local index has the partition key of its table, which has a sort key. */
    | 'localKey'
    /** A key that is no text, number or bytes. */
    | 'keyType'
    /** An item in none of the tables. */
    | 'noTable'
    /** An item without a key of its table. */
    | 'noKeyValue'
    /** Two kinds of items that would write over each other. */
    | 'sameKey'
    /** All items of a kind have the same partition key. */
    | 'onePartition'
    | 'noItem'
    | 'noField'
    /** Only reading the whole table finds it. */
    | 'scan'
    | 'numberInText'
    | Cost;
  /** The card or the row that it is about. */
  readonly id: ThingId;
  /** What it is called, and what is wrong with it: names of attributes or items. */
  readonly names: readonly string[];
};
/** Those that only cost more, or that somebody may want so. */
export const COSTS: ReadonlySet<DynamoProblem['kind']> = new Set([
  'filter',
  'others',
  'order',
  'partial',
  'onePartition',
]);

/** What a table and an index can be called. */
const NAME = /^[\w.-]{3,255}$/u;
const MOST_GLOBAL = 20;
const MOST_LOCAL = 5;
const MOST_PARTS = 4;
const KEY_TYPES = new Set(['S', 'N', 'B']);

const again = (names: readonly string[], at: number): boolean =>
  names.indexOf(names[at] ?? '') < at;

function inTable(design: Design, table: Table): DynamoProblem[] {
  const { id, name, indexes } = table;
  const found: DynamoProblem[] = [];
  const say = (kind: DynamoProblem['kind'], at: ThingId, ...names: readonly string[]): void => {
    found.push({ kind, id: at, names });
  };
  if (!NAME.test(name)) say('badName', id, name);
  const main = mainOf(table);
  if (main === undefined) say('noKey', id, name);
  const names = indexes.map((index) => index.name);
  indexes.forEach((index, i) => {
    const { kind, partition, sort } = index;
    const label = kind === 'table' ? name : index.name;
    if (kind !== 'table' && !NAME.test(index.name)) say('badName', index.id, index.name);
    if (again(names, i)) say('sameName', index.id, label);
    const most = kind === 'global' ? MOST_PARTS : 1;
    if (Math.max(partition.length, sort.length) > most || (kind === 'local' && sort.length === 0))
      say('keyParts', index.id, label);
    if (kind === 'local' && main !== undefined) {
      const isShared = main.partition[0]?.name === partition[0]?.name && main.sort.length > 0;
      if (!isShared) say('localKey', index.id, label);
    }
    [...partition, ...sort].forEach((part) => {
      if (!KEY_TYPES.has(keyType(design, table, part.name)))
        say('keyType', index.id, label, part.name);
    });
  });
  const count = (kind: string): number => indexes.filter((one) => one.kind === kind).length;
  if (count('global') > MOST_GLOBAL || count('local') > MOST_LOCAL) say('tooMany', id, name);
  return found;
}

const valuesOf = (item: Item, table: Table): string | undefined => {
  const main = mainOf(table);
  const keys = main && keysIn(item, main);
  return keys && [...keys.partition, ...keys.sort].map(({ pieces }) => saidBy(pieces)).join('\n');
};
function inItem(design: Design, item: Item): DynamoProblem[] {
  const { id, name, table, attributes } = item;
  if (table === undefined) return [{ kind: 'noTable', id, names: [name] }];
  const main = mainOf(table);
  const missing = [...(main?.partition ?? []), ...(main?.sort ?? [])].filter(
    (part) => attributeIn(item, part.name) === undefined,
  );
  const own = valuesOf(item, table);
  const twin = design.items.find(
    (other) => other.table === table && valuesOf(other, table) === own,
  );
  const names = attributes.map((one) => one.name);
  // An item of which there is only one may well have a key that is always the same
  const isMany = own?.includes('{') === true;
  return [
    ...missing.map((part) => ({ kind: 'noKeyValue' as const, id, names: [name, part.name] })),
    ...(own !== undefined && twin !== undefined && twin !== item
      ? [{ kind: 'sameKey' as const, id, names: [name, twin.name] }]
      : []),
    ...attributes.flatMap((one, i) =>
      again(names, i) ? [{ kind: 'sameName' as const, id: one.id, names: [one.name] }] : [],
    ),
    ...table.indexes.flatMap((index) => {
      const keys = keysIn(item, index);
      const isFixed = keys?.partition.every(({ pieces }) => pieces.every((one) => 'text' in one));
      const [first] = keys?.partition ?? [];
      return isMany && isFixed === true && first !== undefined
        ? [{ kind: 'onePartition' as const, id: first.id, names: [name, saidBy(first.pieces)] }]
        : [];
    }),
  ];
}

function inAnswer(design: Design, answer: Answer): DynamoProblem[] {
  const { read, how, costs, filters, index } = answer;
  const { id, name } = read;
  if (how === 'scan') return [{ kind: 'scan', id, names: [name] }];
  const said: Readonly<Record<Cost, string>> = {
    filter: filters.join(', '),
    others: index?.name ?? '',
    order: read.order?.field ?? '',
    partial: index?.name ?? '',
  };
  return [
    ...costs.map((kind) => ({ kind, id, names: [name, said[kind]] })),
    ...numbersInText(design, answer).map((field) => ({
      kind: 'numberInText' as const,
      id,
      names: [name, field],
    })),
  ];
}

function inRead(read: Read): DynamoProblem[] {
  const { id, name, strangers } = read;
  const say =
    (kind: DynamoProblem['kind']) =>
    (what: string): DynamoProblem => ({ kind, id, names: [name, what] });
  return strangers.length > 0
    ? strangers.map(say('noItem'))
    : unknownFields(read).map(say('noField'));
}
const twice = (all: readonly { readonly id: ThingId; readonly name: string }[]): DynamoProblem[] =>
  all
    .filter((_, i) =>
      again(
        all.map(({ name }) => name.toLowerCase()),
        i,
      ),
    )
    .map(({ id, name }) => ({ kind: 'sameName', id, names: [name] }));
export function dynamoProblemsIn(design: Design): readonly DynamoProblem[] {
  const { tables, items, reads, unread } = design;
  return [
    ...unread.map(({ id, text }) => ({ kind: 'unread' as const, id, names: [text] })),
    ...twice(tables),
    ...twice(items),
    ...tables.flatMap((table) => inTable(design, table)),
    ...items.flatMap((item) => inItem(design, item)),
    ...reads.flatMap(inRead),
    ...answersTo(design).flatMap((answer) => inAnswer(design, answer)),
  ];
}
