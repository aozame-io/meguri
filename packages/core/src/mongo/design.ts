/** What the cards of a design for MongoDB say: collections with their fields and indexes, and what is asked of them. */
import type { ThingId } from '../brands';
import { listed, patternIn } from '../designs/rowWords';
import type { Card, Row } from '../designs/speech';

/** The types that a field can have, with other words for them. */
const TYPES: Readonly<Record<string, string>> = {
  any: 'any',
  array: 'array',
  bindata: 'binData',
  bool: 'bool',
  boolean: 'bool',
  date: 'date',
  decimal: 'decimal',
  decimal128: 'decimal',
  double: 'double',
  int: 'int',
  int32: 'int',
  int64: 'long',
  integer: 'int',
  javascript: 'javascript',
  long: 'long',
  maxkey: 'maxKey',
  minkey: 'minKey',
  mixed: 'any',
  null: 'null',
  number: 'number',
  object: 'object',
  objectid: 'objectId',
  regex: 'regex',
  string: 'string',
  timestamp: 'timestamp',
  uuid: 'binData',
};
export type Field = {
  readonly id: ThingId;
  /** With dots for what lies in others: `address.city`. */
  readonly path: string;
  /** Several when it can be one or the other: `string | null`. */
  readonly types: readonly string[];
  /** Words that are no types of MongoDB. */
  readonly strangeTypes: readonly string[];
  readonly isList: boolean;
  readonly isRequired: boolean;
  /** The collection whose `_id` it holds. */
  readonly refersTo?: string | undefined;
};
const WAYS = ['asc', 'desc', 'hashed', 'text', '2dsphere', '2d'] as const;
type IndexWay = (typeof WAYS)[number];
type IndexPart = { readonly path: string; readonly way: IndexWay };
export type Index = {
  readonly id: ThingId;
  readonly parts: readonly IndexPart[];
  readonly isUnique: boolean;
  readonly isSparse: boolean;
  /** Only documents with some condition are in it. */
  readonly isPartial: boolean;
  /** After how many seconds a document is removed. */
  readonly expires?: number | undefined;
};
export type Collection = {
  readonly id: ThingId;
  readonly name: string;
  readonly fields: readonly Field[];
  readonly indexes: readonly Index[];
};
type Order = { readonly path: string; readonly isDown: boolean };
export type Read = {
  readonly id: ThingId;
  readonly name: string;
  /** The first is searched, and the others are joined to it. */
  readonly collections: readonly Collection[];
  readonly strangers: readonly string[];
  readonly given: readonly string[];
  readonly ranges: readonly string[];
  readonly order: readonly Order[];
};
export type Design = {
  readonly collections: readonly Collection[];
  readonly reads: readonly Read[];
  /** Rows that nobody can read. */
  readonly unread: readonly Row[];
};

const wayIn = (word = 'asc'): IndexWay => WAYS.find((way) => way === word.toLowerCase()) ?? 'asc';
/** `customerId, orderedAt desc`. Nothing where a part is more than a name and a way. */
function partsIn(text: string): IndexPart[] | undefined {
  const parts = listed(text, /[,、]/u).map((one) => {
    const { path, way } = /^(?<path>.+?)(?:\s+(?<way>\S+))?$/u.exec(one)?.groups ?? {};
    if (path === undefined) return undefined;
    const isWay = way === undefined || WAYS.some((known) => known === way.toLowerCase());
    return isWay ? { path, way: wayIn(way) } : undefined;
  });
  const known = parts.filter((part) => part !== undefined);
  return known.length === 0 || known.length < parts.length ? undefined : known;
}
const OPTION = /^(?:unique|sparse|partial|expires\s+\d+)$/iu;
/** `index email (unique)`. */
function indexIn({ id, text }: Row): Index | undefined {
  const found = /^index\s+(?<parts>[^():：]+?)\s*(?:\((?<options>[^()]*)\))?$/iu.exec(text)?.groups;
  const parts = partsIn(found?.['parts'] ?? '');
  const options = listed(found?.['options'] ?? '', /[,、]/u).map((one) => one.toLowerCase());
  if (parts === undefined || !options.every((one) => OPTION.test(one))) return undefined;
  const seconds = options.find((one) => one.startsWith('expires'))?.replace(/^expires\s+/u, '');
  return {
    id,
    parts,
    isUnique: options.includes('unique'),
    isSparse: options.includes('sparse'),
    isPartial: options.includes('partial'),
    expires: seconds === undefined ? undefined : Number(seconds),
  };
}
/** `customerId: objectId -> customers (required)`. */
function fieldIn({ id, text }: Row): Field | undefined {
  const found =
    /^(?<path>[^:：]*[^:：\s])\s*[:：]\s*(?<types>[^()>→]+?)\s*(?:(?:->|→)\s*(?<to>[^()]+?))?\s*(?<required>\(\s*required\s*\))?$/iu.exec(
      text,
    )?.groups;
  if (found === undefined) return undefined;
  const { path = '', types = '', to, required } = found;
  const words = listed(types, /\|/u);
  const bare = words.map((word) => word.replace(/\s*\[\s*\]$/u, ''));
  const known = bare.map((word) =>
    Object.hasOwn(TYPES, word.toLowerCase()) ? TYPES[word.toLowerCase()] : undefined,
  );
  return {
    id,
    path,
    types: [...new Set(known.filter((one) => one !== undefined))],
    strangeTypes: bare.filter((_, i) => known[i] === undefined),
    isList: words.some((word, i) => word !== bare[i]) || known.includes('array'),
    isRequired: required !== undefined,
    refersTo: to,
  };
}
const isIndex = ({ text }: Row): boolean => /^index\s/iu.test(text) && !/[:：]/u.test(text);

function readOf({ id, text }: Row, all: readonly Collection[]): Read | undefined {
  const found = patternIn(text);
  const order = found === undefined || found.order === '' ? [] : partsIn(found.order);
  if (found === undefined || order === undefined) return undefined;
  if (order.some(({ way }) => way !== 'asc' && way !== 'desc')) return undefined;
  const { name, of, given, ranges } = found;
  const collections = of.map((one) => all.find((collection) => collection.name === one));
  return {
    id,
    name,
    collections: collections.filter((one) => one !== undefined),
    strangers: of.filter((_, i) => collections[i] === undefined),
    given,
    ranges,
    order: order.map(({ path, way }) => ({ path, isDown: way === 'desc' })),
  };
}

export function designOf(cards: readonly Card[]): Design {
  const unread: Row[] = [];
  const readable = <Found>(rows: readonly Row[], read: (row: Row) => Found | undefined): Found[] =>
    rows.flatMap((row) => {
      const found = row.text === '' ? undefined : read(row);
      if (found === undefined && row.text !== '') unread.push(row);
      return found ?? [];
    });
  const collections = cards
    .filter(({ kind }) => kind === 'collection')
    .map(({ id, text, rows }): Collection => {
      const [indexes, fields] = [
        rows.filter((row) => isIndex(row)),
        rows.filter((row) => !isIndex(row)),
      ];
      return {
        id,
        name: text,
        fields: readable(fields, fieldIn),
        indexes: readable(indexes, indexIn),
      };
    });
  const reads = cards
    .filter(({ kind }) => kind === 'reads')
    .flatMap(({ rows }) => readable(rows, (row) => readOf(row, collections)));
  return { collections, reads, unread };
}

/** The lists that a field is, or lies in: an index has an entry for each thing in them. */
export const listsAround = ({ fields }: Collection, path: string): string[] =>
  fields
    .filter((one) => one.isList && (one.path === path || path.startsWith(`${one.path}.`)))
    .map((one) => one.path);
/** Whether documents have such a field, as far as the card tells. Each has an `_id`. */
export const hasField = ({ fields }: Collection, path: string): boolean =>
  path === '_id' ||
  fields.some(
    (one) =>
      one.path === path ||
      one.path.startsWith(`${path}.`) ||
      (path.startsWith(`${one.path}.`) && one.types.includes('any')),
  );
