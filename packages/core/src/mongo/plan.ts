/**
 * How MongoDB finds what is asked for: with which index, and what it has to do besides. As the documentation has it: fields
 * that are given come first in an index, then those that say the order, then those that are given from here to there (ESR).
 */
import { listsAround, type Collection, type Design, type Index, type Read } from './design';

export type Cost =
  /** Entries or documents are looked at that are not given back. */
  | 'filter'
  /** All that is found has to be put in order in memory. */
  | 'order'
  /** To join another collection, all of it is read. */
  | 'lookupScan'
  /** Nothing says how the documents of the other collection belong to these. */
  | 'noReference';
export type Answer = {
  readonly read: Read;
  /** `id`: by the `_id`, for which there is always an index. */
  readonly how: 'id' | 'index' | 'scan';
  readonly costs: readonly Cost[];
  readonly collection?: Collection | undefined;
  readonly index?: Index | undefined;
  /** The fields for which entries are looked at in vain. */
  readonly unindexed: readonly string[];
  /** The other collections that cannot be joined well. */
  readonly unjoined: readonly string[];
};
type Found = Pick<Answer, 'costs' | 'index' | 'unindexed'> & {
  /** How many given fields the index goes to at once. */
  readonly bounds: number;
};

/** What an index does for a search, or nothing where it cannot be used. */
function foundWith(read: Read, collection: Collection, index: Index): Found | undefined {
  const given = new Set(read.given);
  const ranges = new Set(read.ranges);
  // What is given is the same in all that is found
  const order = read.order.filter(({ path }) => !given.has(path));
  const all = [...given, ...ranges];
  const known = new Set(all);
  /** Fields that the index leads to without looking at others in between. */
  const bound = new Set<string>();
  let [sorted, isGap, isRanged] = [0, false, false];
  let isTurned: boolean | undefined;
  index.parts.forEach(({ path, way }) => {
    if (way !== 'asc' && way !== 'desc') {
      if (way === 'hashed' && given.has(path) && !isGap && !isRanged && sorted === 0)
        bound.add(path);
      else isGap = true;
      return;
    }
    if (given.has(path)) {
      if (!isGap && !isRanged && sorted === 0) bound.add(path);
      return;
    }
    const next = order[sorted];
    const turn = next !== undefined && next.isDown !== (way === 'desc');
    const lists = listsAround(collection, path);
    // The entries of a list are only in order when all of them are read
    const isTorn = all.some((one) =>
      listsAround(collection, one).some((list) => lists.includes(list)),
    );
    if (
      next?.path === path &&
      !isGap &&
      !isRanged &&
      !isTorn &&
      (isTurned === undefined || isTurned === turn)
    ) {
      sorted += 1;
      isTurned = turn;
      if (ranges.has(path)) bound.add(path);
      return;
    }
    if (ranges.has(path) && !isGap && !isRanged) {
      bound.add(path);
      isRanged = true;
      return;
    }
    isGap = true;
  });
  const [first] = index.parts;
  // MongoDB leaves out only what the index itself goes to
  const isInOrder =
    sorted === order.length &&
    read.order.every(({ path }) => !given.has(path) || bound.has(path));
  const isLedTo = first !== undefined && known.has(first.path) && bound.has(first.path);
  // Without a condition it is read from one end to the other, where it is in the order that is asked for
  const isWalked = all.length === 0 && order.length > 0 && isInOrder && !index.isSparse;
  if (index.isPartial || !(isLedTo || isWalked)) return undefined;
  const isOne =
    index.isUnique && index.parts.every(({ path }) => given.has(path) && bound.has(path));
  // There is only one document to look at then
  if (isOne) return { costs: [], index, unindexed: [], bounds: index.parts.length };
  const unindexed = all.filter((path) => !bound.has(path));
  return {
    costs: [
      ...(unindexed.length > 0 ? (['filter'] as const) : []),
      ...(isInOrder ? [] : (['order'] as const)),
    ],
    index,
    unindexed,
    bounds: bound.size,
  };
}
const weightOf = ({ costs, unindexed }: Found): number =>
  unindexed.length * 2 + (costs.includes('order') ? 1 : 0);
const best = (found: readonly Found[]): Found | undefined =>
  found.toSorted(
    (a, b) =>
      weightOf(a) - weightOf(b) ||
      b.bounds - a.bounds ||
      (a.index?.parts.length ?? 0) - (b.index?.parts.length ?? 0),
  )[0];

/** What joining another collection costs (`$lookup`): it is cheap by the `_id`, or with an index on the field that refers here. */
function costOfJoin(before: readonly Collection[], other: Collection): Cost | undefined {
  const names = new Set(before.map(({ name }) => name));
  if (before.some(({ fields }) => fields.some(({ refersTo }) => refersTo === other.name)))
    return undefined;
  const back = other.fields.filter(({ refersTo }) => names.has(refersTo ?? ''));
  if (back.length === 0) return 'noReference';
  const isIndexed = back.some(({ path }) =>
    other.indexes.some(
      ({ parts: [first], isPartial }) =>
        !isPartial && first?.path === path && ['asc', 'desc', 'hashed'].includes(first.way),
    ),
  );
  return isIndexed ? undefined : 'lookupScan';
}

function answerTo(read: Read): Answer {
  const [collection, ...others] = read.collections;
  if (collection === undefined)
    return { read, how: 'scan', costs: [], unindexed: [], unjoined: [] };
  const joins = others.map((other, i) => costOfJoin(read.collections.slice(0, i + 1), other));
  const costs = [...new Set(joins.filter((one) => one !== undefined))];
  const unjoined = others.filter((_, i) => joins[i] !== undefined).map(({ name }) => name);
  if (read.given.includes('_id'))
    return { read, how: 'id', costs, collection, unindexed: [], unjoined };
  const own: Index = {
    id: collection.id,
    parts: [{ path: '_id', way: 'asc' }],
    isUnique: true,
    isSparse: false,
    isPartial: false,
  };
  const found = best(
    [own, ...collection.indexes].flatMap((index) => foundWith(read, collection, index) ?? []),
  );
  if (found === undefined) return { read, how: 'scan', costs, collection, unindexed: [], unjoined };
  const { index, unindexed } = found;
  return {
    read,
    how: index === own ? 'id' : 'index',
    costs: [...found.costs, ...costs],
    collection,
    index: index === own ? undefined : index,
    unindexed,
    unjoined,
  };
}
export const answersTo = ({ reads }: Design): Answer[] => reads.map((read) => answerTo(read));

const NAMES = { id: '_id', index: 'IXSCAN', scan: 'COLLSCAN' } as const;
/** In the words of `explain()`: `IXSCAN`, `IXSCAN + filter`. */
export const answerLabel = ({ read, how, costs }: Answer): string =>
  [
    NAMES[how],
    ...(costs.includes('filter') ? ['filter'] : []),
    ...(costs.includes('order') ? ['sort'] : []),
    ...(read.collections.length > 1
      ? [costs.includes('lookupScan') ? '$lookup (COLLSCAN)' : '$lookup']
      : []),
  ].join(' + ');

const key = (path: string): string =>
  /^[A-Za-z_$][\w$]*$/u.test(path) ? path : JSON.stringify(path);
export const shellObject = (entries: readonly (readonly [string, string])[]): string =>
  entries.length === 0
    ? '{}'
    : `{ ${entries.map(([path, value]) => `${key(path)}: ${value}`).join(', ')} }`;
/** `find({ customerId: … }).sort({ orderedAt: -1 })`. */
export function commandFor({ given, ranges, order }: Read): string {
  const search = shellObject([
    ...given.map((path) => [path, '…'] as const),
    ...ranges.map((path) => [path, '{ $gte: …, $lt: … }'] as const),
  ]);
  const sort = shellObject(order.map(({ path, isDown }) => [path, isDown ? '-1' : '1'] as const));
  return `find(${search})${order.length === 0 ? '' : `.sort(${sort})`}`;
}
