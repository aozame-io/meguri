/** How each thing that is to be read can be read: with which key or index, and what DynamoDB has to read beside it. */
import {
  attributeIn,
  fieldsOf,
  keyType,
  saidBy,
  type Attribute,
  type Design,
  type Index,
  type Item,
  type Piece,
  type Read,
  type Table,
} from './design';

/** What makes a way to read worse than it could be. */
export type Cost =
  /** Read, paid for, and thrown away by a filter. */
  | 'filter'
  /** Items of another kind lie between them. */
  | 'others'
  /** The order has to be made by who reads. */
  | 'order'
  /** The index does not have all of the item. */
  | 'partial';
export type Answer = {
  readonly read: Read;
  /** `scan`: nothing but reading the whole table finds it. */
  readonly how: 'get' | 'query' | 'scan';
  readonly table?: Table | undefined;
  readonly index?: Index | undefined;
  /** The condition for the keys, as it is written for a query. */
  readonly keys: string;
  /** What only a filter can look at. */
  readonly filters: readonly string[];
  readonly costs: readonly Cost[];
};

const isGiven = (piece: Piece, given: ReadonlySet<string>): boolean =>
  'text' in piece || given.has(piece.field);
const fieldsIn = (pieces: readonly Piece[]): string[] =>
  pieces.flatMap((one) => ('field' in one ? [one.field] : []));

/** What always stands at the beginning of a value, and whether that is all of it. */
function startOf(pieces: readonly Piece[]): { readonly text: string; readonly isAll: boolean } {
  const at = pieces.findIndex((one) => 'field' in one);
  const fixed = at === -1 ? pieces : pieces.slice(0, at);
  return { text: saidBy(fixed), isAll: at === -1 };
}
/** Whether two attributes could hold the same, or one what the other begins with. */
function canMeet(a: readonly Piece[], b: readonly Piece[]): boolean {
  const [one, other] = [startOf(a), startOf(b)];
  if (one.isAll && other.isAll) return one.text === other.text;
  return one.text.startsWith(other.text) || other.text.startsWith(one.text);
}

/** How far the parts of a sort key are known, and what then goes from here to there. */
type Reach = {
  readonly whole: readonly Attribute[];
  /** The first that is not known to its end. */
  readonly open?: { readonly attribute: Attribute; readonly known: readonly Piece[] } | undefined;
  readonly next?: string | undefined;
};
function reachOf(sort: readonly Attribute[], given: ReadonlySet<string>): Reach {
  const at = sort.findIndex(({ pieces }) => !pieces.every((one) => isGiven(one, given)));
  const attribute = sort[at];
  if (attribute === undefined) return { whole: sort };
  const stop = attribute.pieces.findIndex((one) => !isGiven(one, given));
  const [next] = fieldsIn(attribute.pieces.slice(stop));
  return {
    whole: sort.slice(0, at),
    open: { attribute, known: attribute.pieces.slice(0, stop) },
    next,
  };
}

const equal = ({ name, pieces }: Attribute): string => `${name} = ${saidBy(pieces)}`;
function conditionOf(partition: readonly Attribute[], reach: Reach, isRange: boolean): string {
  const { whole, open, next = '' } = reach;
  const said = [...partition, ...whole].map(equal);
  if (open === undefined) return said.join(' AND ');
  const { attribute, known } = open;
  const start = saidBy(known);
  if (isRange)
    said.push(`${attribute.name} BETWEEN ${start}{${next} from} AND ${start}{${next} to}`);
  else if (start !== '') said.push(`begins_with(${attribute.name}, ${start})`);
  return said.join(' AND ');
}

const allOf = <T>(all: readonly (T | undefined)[]): T[] | undefined => {
  const found = all.filter((one) => one !== undefined);
  return found.length === all.length ? found : undefined;
};
type Keys = { readonly partition: readonly Attribute[]; readonly sort: readonly Attribute[] };
/** What an item has as the keys of an index. Nothing for one that is not in it. */
export function keysIn(item: Item, { partition, sort }: Index): Keys | undefined {
  const [first, second] = [partition, sort].map((parts) =>
    allOf(parts.map(({ name }) => attributeIn(item, name))),
  );
  return first === undefined || second === undefined
    ? undefined
    : { partition: first, sort: second };
}
const values = (all: readonly Attribute[]): string => JSON.stringify(all.map(equal));

/** One way to read it, or nothing where this index does not lead there. */
function through(design: Design, read: Read, table: Table, index: Index): Answer | undefined {
  const given = new Set(read.given);
  const found = allOf(read.items.map((item) => keysIn(item, index)));
  const [main] = found ?? [];
  if (found === undefined || main === undefined) return undefined;
  const { partition } = main;
  if (!partition.every(({ pieces }) => pieces.every((one) => isGiven(one, given))))
    return undefined;
  // All kinds that are read at once have to lie together
  if (found.some((keys) => values(keys.partition) !== values(partition))) return undefined;
  const reaches = found.map(({ sort }) => reachOf(sort, given));
  const isOnly = found.length === 1;
  const [first] = reaches;
  // Several kinds have what they share at the beginning of their sort keys, if there is anything
  const reach: Reach =
    first !== undefined && (isOnly || found.every(({ sort }) => values(sort) === values(main.sort)))
      ? first
      : { whole: [] };
  const isRange = reach.next !== undefined && read.ranges.includes(reach.next);
  const isWhole = reach.open === undefined && isOnly;
  const used = new Set([
    ...partition.flatMap(({ pieces }) => fieldsIn(pieces)),
    ...reach.whole.flatMap(({ pieces }) => fieldsIn(pieces)),
    ...fieldsIn(reach.open?.known ?? []),
    ...(isRange ? [reach.next ?? ''] : []),
  ]);
  const filters = [...read.given, ...read.ranges].filter((field) => !used.has(field));
  const isOne = isWhole && index.kind === 'table';
  const others = design.items.some((item) => {
    if (item.table !== table || read.items.includes(item)) return false;
    const keys = keysIn(item, index);
    if (keys === undefined) return false;
    const isBeside = partition.every((one, i) =>
      canMeet(one.pieces, keys.partition[i]?.pieces ?? []),
    );
    const { open } = reach;
    const isBetween =
      reach.whole.every((one, i) => canMeet(one.pieces, keys.sort[i]?.pieces ?? [])) &&
      (open === undefined ||
        canMeet([...open.known, { field: '' }], keys.sort[reach.whole.length]?.pieces ?? []));
    return isBeside && isBetween;
  });
  const { order } = read;
  const isOrdered =
    order === undefined || isOne || used.has(order.field) || reach.next === order.field;
  const { projection } = index;
  const isPartial =
    index.kind === 'global' &&
    projection !== 'ALL' &&
    read.items.some(({ attributes }) => {
      const has = new Set([
        ...(projection === 'KEYS_ONLY' ? [] : projection),
        ...[index, ...table.indexes.filter(({ kind }) => kind === 'table')].flatMap((one) =>
          [...one.partition, ...one.sort].map(({ name }) => name),
        ),
      ]);
      return attributes.some(({ name }) => !has.has(name));
    });
  return {
    read,
    how: isOne ? 'get' : 'query',
    table,
    index,
    keys: conditionOf(partition, reach, isRange),
    filters,
    costs: [
      ...(filters.length > 0 ? (['filter'] as const) : []),
      ...(others && !isOne ? (['others'] as const) : []),
      ...(isOrdered ? [] : (['order'] as const)),
      ...(isPartial ? (['partial'] as const) : []),
    ],
  };
}

const WEIGHTS: Readonly<Record<Cost, number>> = { filter: 8, others: 8, order: 4, partial: 2 };
const weightOf = ({ how, index, costs, filters }: Answer): number =>
  (how === 'get' ? 0 : 1) +
  // Only the table itself and its local indexes can be asked for what was written just now
  (index?.kind === 'global' ? 0.5 : 0) +
  filters.length +
  costs.reduce((sum, cost) => sum + WEIGHTS[cost], 0);

export function answerTo(design: Design, read: Read): Answer {
  const [table, ...others] = new Set(read.items.map((item) => item.table));
  const nothing: Answer = { read, how: 'scan', table, keys: '', filters: read.given, costs: [] };
  if (table === undefined || others.length > 0) return nothing;
  const ways = table.indexes.flatMap((index) => through(design, read, table, index) ?? []);
  return ways.toSorted((a, b) => weightOf(a) - weightOf(b))[0] ?? nothing;
}
export const answersTo = (design: Design): readonly Answer[] =>
  design.reads
    .filter(({ items, strangers }) => items.length > 0 && strangers.length === 0)
    .map((read) => answerTo(design, read));

/** What is asked for that none of the items has. */
export const unknownFields = ({ items, given, ranges, order }: Read): string[] => {
  const known = items.map(fieldsOf);
  const asked = new Set([...given, ...ranges, ...(order === undefined ? [] : [order.field])]);
  return [...asked].filter((field) => !known.some((all) => all.has(field)));
};
/** Numbers that are read in order while they stand in a text, where 10 comes before 9. */
export function numbersInText(design: Design, { read, table, index }: Answer): string[] {
  if (index === undefined || table === undefined) return [];
  const asked = new Set([...read.ranges, ...(read.order === undefined ? [] : [read.order.field])]);
  const names = new Set(index.sort.map(({ name }) => name));
  const inText = read.items.flatMap((item) =>
    item.attributes
      .filter(({ name, pieces }) => names.has(name) && pieces.length > 1)
      .filter(({ name }) => keyType(design, table, name) === 'S')
      .flatMap(({ pieces }) => fieldsIn(pieces))
      .filter((field) => asked.has(field) && attributeIn(item, field)?.type === 'N'),
  );
  return [...new Set(inText)];
}
