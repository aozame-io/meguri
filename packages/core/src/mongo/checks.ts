/** What is not yet right in a design for MongoDB. */
import type { ThingId } from '../brands';
import type { Problem } from '../designs/speech';
import { hasField, listsAround, type Collection, type Design, type Index } from './design';
import { answersTo, type Answer, type Cost } from './plan';

export type MongoTrouble =
  /** A row that cannot be read. */
  | 'unread'
  /** MongoDB takes no such name for a collection. */
  | 'badName'
  | 'sameName'
  | 'badType'
  /** Nothing has the name that a reference or an access pattern says. */
  | 'noCollection'
  | 'noField'
  /** More indexes than a collection can have. */
  | 'tooMany'
  /** An index with too many fields. */
  | 'keyParts'
  /** An index over two lists that do not lie in each other. */
  | 'twoLists'
  /** A hashed index on a list, or a unique one. */
  | 'hashed'
  /** Documents only go by themselves with an index on one field that is a date. */
  | 'expires'
  /** Another index does all that this one does. */
  | 'spare'
  | 'scan'
  | Cost;
type MongoProblem = Problem<MongoTrouble>;

const MOST_INDEXES = 64;
const MOST_PARTS = 32;
const isName = (name: string): boolean =>
  /^[^.$\0][^$\0]*$/u.test(name) && !/(?:^|\.)system\./u.test(name);

const saidParts = ({ parts }: Index): string =>
  parts.map(({ path, way }) => (way === 'asc' ? path : `${path} ${way}`)).join(', ');
/** Whether `other` begins with all that `index` has, the same way or all turned around. */
function isWithin(index: Index, other: Index): boolean {
  const turned = { asc: 'desc', desc: 'asc' } as const;
  const isLike = (turn: boolean): boolean =>
    index.parts.every(({ path, way }, i) => {
      const like = other.parts[i];
      const own = turn && (way === 'asc' || way === 'desc') ? turned[way] : way;
      return like?.path === path && like.way === own;
    });
  return isLike(false) || isLike(true);
}
const isPlain = ({ isUnique, isSparse, isPartial, expires }: Index): boolean =>
  !isUnique && !isSparse && !isPartial && expires === undefined;

function inIndexes(collection: Collection): MongoProblem[] {
  const { id, name, fields, indexes } = collection;
  const typesOf = (path: string): readonly string[] =>
    fields.find((one) => one.path === path)?.types ?? [];
  const inIndex = (index: Index, at: number): MongoProblem[] => {
    const { parts } = index;
    const said = saidParts(index);
    const lists = parts.map(({ path }) => listsAround(collection, path));
    const areApart = lists.some((one, i) =>
      lists.slice(i + 1).some((two) => {
        const [deep, other] = [one.at(-1), two.at(-1)];
        return (
          deep !== undefined && other !== undefined && !one.includes(other) && !two.includes(deep)
        );
      }),
    );
    const hashed = parts.filter(({ way }) => way === 'hashed');
    const isBadHash =
      hashed.length > 1 ||
      (hashed.length === 1 &&
        (index.isUnique || hashed.some(({ path }) => listsAround(collection, path).length > 0)));
    const isBadExpiry =
      index.expires !== undefined &&
      (parts.length !== 1 ||
        parts.some(
          ({ path }) =>
            path === '_id' || !typesOf(path).some((type) => type === 'date' || type === 'any'),
        ));
    const wider =
      isPlain(index) &&
      indexes.find(
        (other, i) =>
          i !== at &&
          !other.isSparse &&
          !other.isPartial &&
          isWithin(index, other) &&
          // Of two that are the same, the second is one too many
          (other.parts.length > parts.length || !isPlain(other) || i < at),
      );
    const problem = (kind: MongoTrouble, ...names: string[]): MongoProblem => ({
      kind,
      id: index.id,
      names: [said, ...names],
    });
    return [
      ...parts
        .filter(({ path }) => !hasField(collection, path))
        .map(({ path }) => problem('noField', path)),
      ...(parts.length > MOST_PARTS ? [problem('keyParts')] : []),
      ...(areApart ? [problem('twoLists')] : []),
      ...(isBadHash ? [problem('hashed')] : []),
      ...(isBadExpiry ? [problem('expires')] : []),
      ...(wider === false || wider === undefined ? [] : [problem('spare', saidParts(wider))]),
    ];
  };
  return [
    // One is there without being asked for: that of the `_id`
    ...(indexes.length + 1 > MOST_INDEXES ? [{ kind: 'tooMany', id, names: [name] } as const] : []),
    ...indexes.flatMap((index, at) => inIndex(index, at)),
  ];
}
function twice<One extends { readonly id: ThingId }>(
  all: readonly One[],
  nameOf: (one: One) => string,
): MongoProblem[] {
  return all
    .filter((one, i) => all.findIndex((other) => nameOf(other) === nameOf(one)) < i)
    .map((one) => ({ kind: 'sameName', id: one.id, names: [nameOf(one)] }));
}
function inAnswer({ read, how, costs, collection, unindexed, unjoined }: Answer): MongoProblem[] {
  const { id, name, strangers, given, ranges, order } = read;
  if (collection === undefined || strangers.length > 0)
    return strangers.map((one) => ({ kind: 'noCollection', id, names: [name, one] }));
  const asked = new Set([...given, ...ranges, ...order.map(({ path }) => path)]);
  const missing = [...asked].filter((path) => !hasField(collection, path));
  if (missing.length > 0)
    return missing.map((path) => ({ kind: 'noField', id, names: [name, path] }));
  const more: Readonly<Record<Cost, string>> = {
    filter: unindexed.join(', '),
    order: order.map(({ path }) => path).join(', '),
    lookupScan: unjoined.join(', '),
    noReference: unjoined.join(', '),
  };
  return [
    ...(how === 'scan' ? [{ kind: 'scan', id, names: [name] } as const] : []),
    ...costs.map((kind) => ({ kind, id, names: [name, more[kind]] })),
  ];
}

function inCollection(collection: Collection, names: ReadonlySet<string>): MongoProblem[] {
  const { id: card, name, fields } = collection;
  return [
    ...(isName(name) ? [] : [{ kind: 'badName', id: card, names: [name] } as const]),
    ...twice(fields, ({ path }) => path),
    ...fields.flatMap(({ id, path, strangeTypes }) =>
      strangeTypes.map((type): MongoProblem => ({ kind: 'badType', id, names: [path, type] })),
    ),
    ...fields.flatMap(({ id, path, refersTo }): MongoProblem[] =>
      refersTo === undefined || names.has(refersTo)
        ? []
        : [{ kind: 'noCollection', id, names: [path, refersTo] }],
    ),
    ...inIndexes(collection),
  ];
}

export function mongoProblemsIn(design: Design): MongoProblem[] {
  const { collections, unread } = design;
  const names = new Set(collections.map(({ name }) => name));
  return [
    ...unread.map(({ id, text }): MongoProblem => ({ kind: 'unread', id, names: [text] })),
    ...twice(collections, ({ name }) => name),
    ...collections.flatMap((collection) => inCollection(collection, names)),
    ...answersTo(design).flatMap((answer) => inAnswer(answer)),
  ];
}

/** What each is called for an AI. */
export const MONGO_SAID: Readonly<Record<MongoTrouble, string>> = {
  unread: 'this row of the design for MongoDB cannot be read',
  badName:
    'the name of a collection has no “$”, and does not begin with “.” or “system.”',
  sameName: 'another one has this name',
  badType:
    'MongoDB has no such type. Write string, int, long, double, decimal, bool, date, objectId, object, binData or any',
  noCollection: 'there is no collection with this name',
  noField: 'the collection has no such field',
  tooMany: 'a collection has up to 64 indexes, with the one of the _id',
  keyParts: 'an index has up to 32 fields',
  twoLists: 'an index can go over one list only, or MongoDB refuses the documents',
  hashed:
    'one field of an index can be hashed, that is no list, and such an index cannot be unique',
  expires:
    'documents only go by themselves with an index on one field that is a date, and not the _id',
  spare: 'the second index does all that this one does, so it only makes writing slower',
  scan: 'no index finds this: MongoDB would read the whole collection',
  filter: 'the index does not lead to this, so MongoDB looks at more than it gives back',
  order:
    'the index is not in this order, so all that is found is sorted in memory. Put the given fields first in the index, then the order, then the ranges',
  lookupScan:
    'no index begins with the field that refers back, so $lookup has to read all of this collection',
  noReference:
    'no field says which documents of this collection belong to those, such as “customerId: objectId -> customers”',
};
