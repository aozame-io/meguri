/**
 * A design for DynamoDB: tables with their keys and indexes, the kinds of items in them, and what is to be read. It is told
 * by cards with a title and rows. The rows are all that is known of it, so that they can be typed on the page and in a text.
 */
import type { ThingId } from '../brands';

export type CardKind = 'table' | 'item' | 'reads';
export type Row = { readonly id: ThingId; readonly text: string };
export type Card = Row & { readonly kind: CardKind; readonly rows: readonly Row[] };

/** The types that a key can have: a text, a number or bytes. */
type KeyType = 'S' | 'N' | 'B';
type KeyPart = { readonly name: string; readonly type?: KeyType | undefined };
export type Projection = 'ALL' | 'KEYS_ONLY' | readonly string[];
/** The table itself, or one of its indexes. */
export type Index = {
  readonly id: ThingId;
  readonly kind: 'table' | 'global' | 'local';
  /** Empty for the table itself. */
  readonly name: string;
  readonly partition: readonly KeyPart[];
  readonly sort: readonly KeyPart[];
  readonly projection: Projection;
};
export type Table = {
  readonly id: ThingId;
  readonly name: string;
  /** The table itself comes first, if its keys are said. */
  readonly indexes: readonly Index[];
};

/** `ORDER#{orderId}` in pieces: words that are always the same, and what is filled in. */
export type Piece = { readonly text: string } | { readonly field: string };
export type Attribute = {
  readonly id: ThingId;
  readonly name: string;
  /** As DynamoDB calls it: `S`, `N`, `BOOL`, `M`. Empty where it is not said. */
  readonly type: string;
  /** What it is made of. One that is only itself is `{itself}`. */
  readonly pieces: readonly Piece[];
  readonly isMade: boolean;
};
export type Item = {
  readonly id: ThingId;
  readonly name: string;
  /** Missing where nobody can tell which of the tables it is in. */
  readonly table: Table | undefined;
  readonly attributes: readonly Attribute[];
};
export type Read = {
  readonly id: ThingId;
  readonly name: string;
  readonly items: readonly Item[];
  /** Names of items that there are none of. */
  readonly strangers: readonly string[];
  /** What is known when it is read. */
  readonly given: readonly string[];
  /** What is known from here to there. */
  readonly ranges: readonly string[];
  readonly order?: { readonly field: string; readonly isDown: boolean } | undefined;
};
export type Design = {
  readonly tables: readonly Table[];
  readonly items: readonly Item[];
  readonly reads: readonly Read[];
  /** Rows that say nothing that is known here. */
  readonly unread: readonly Row[];
};

const listed = (text: string, sign: RegExp): string[] =>
  text
    .split(sign)
    .map((one) => one.trim())
    .filter((one) => one !== '');

function partOf(text: string): KeyPart {
  const { name = text, type } = /^(?<name>.+?)\s*:\s*(?<type>[SNB])$/u.exec(text)?.groups ?? {};
  return { name, type: type === 'N' || type === 'B' || type === 'S' ? type : undefined };
}
const partsIn = (text = ''): KeyPart[] => listed(text, /\+/u).map(partOf);
function projectionOf(note: string | undefined): Projection | undefined {
  if (note === undefined || /^all$/iu.test(note)) return 'ALL';
  if (/^keys[_ ]only$/iu.test(note)) return 'KEYS_ONLY';
  const names = /^(?:include|only)\s*:?\s+(?<names>.+)$/iu.exec(note)?.groups?.['names'];
  return names === undefined ? undefined : listed(names, /,/u);
}
/** `key: PK, SK`, `GSI1: GSI1PK, GSI1SK (KEYS_ONLY)`, `local LSI1: PK, createdAt: N`. */
export function indexOf({ id, text }: Row): Index | undefined {
  const found =
    /^(?<local>local\s+)?(?<name>[^\s:]+)\s*:\s*(?<keys>[^()]+?)\s*(?:\((?<note>[^()]*)\))?$/iu.exec(
      text.trim(),
    )?.groups;
  if (found === undefined) return undefined;
  const { local, name = '', keys = '', note } = found;
  const [partition, sort, ...others] = keys.split(',');
  const projection = projectionOf(note?.trim());
  if (partsIn(partition).length === 0 || others.length > 0 || projection === undefined)
    return undefined;
  const isTable = local === undefined && /^key$/iu.test(name);
  return {
    id,
    kind: isTable ? 'table' : local === undefined ? 'global' : 'local',
    name: isTable ? '' : name,
    partition: partsIn(partition),
    sort: partsIn(sort),
    projection,
  };
}
function piecesOf(text: string): Piece[] {
  return text.split(/(?=\{[^{}]+\})|(?<=\})/u).flatMap((part): Piece[] => {
    const field = /^\{(?<field>[^{}]+)\}$/u.exec(part)?.groups?.['field']?.trim();
    if (field !== undefined) return [{ field }];
    return part === '' ? [] : [{ text: part }];
  });
}
/** `PK = CUSTOMER#{customerId}`, `total: N`, `createdAt: N = {placedAt}`. */
function attributeOf({ id, text }: Row): Attribute | undefined {
  const found = /^(?<name>[^=]+?)(?:\s*:\s*(?<type>[A-Za-z]+))?\s*(?:=\s*(?<made>.*))?$/u.exec(
    text.trim(),
  )?.groups;
  const { name = '', type = '', made } = found ?? {};
  if (name === '' || made === '') return undefined;
  const isMade = made !== undefined;
  return { id, name, type, isMade, pieces: isMade ? piecesOf(made) : [{ field: name }] };
}

const isSame = (a: string, b: string): boolean => a.toLowerCase() === b.toLowerCase();
/** `newest orders: Order by customerId, placedAt.. sorted placedAt desc`. */
function readOf({ id, text }: Row, items: readonly Item[]): Read | undefined {
  const found =
    /^(?<name>.*\S)\s*[:：]\s*(?<of>[^:：]+?)(?:\s+by\s+(?<by>[^:：]+?))?(?:\s+sorted\s+(?:by\s+)?(?<order>[^:：]+?)(?:\s+(?<way>asc|desc))?)?$/iu.exec(
      text.trim(),
    )?.groups;
  if (found === undefined) return undefined;
  const { name = '', of = '', by = '', order, way = '' } = found;
  const names = listed(of, /[+,、]/u);
  const known = listed(by, /[,、]/u).map((one) => ({
    field: one.replace(/\s*(?:\.\.|…)$/u, ''),
    isRange: /(?:\.\.|…)$/u.test(one),
  }));
  return {
    id,
    name,
    items: names.flatMap((one) => items.find((item) => isSame(item.name, one)) ?? []),
    strangers: names.filter((one) => !items.some((item) => isSame(item.name, one))),
    given: known.filter(({ isRange }) => !isRange).map(({ field }) => field),
    ranges: known.filter(({ isRange }) => isRange).map(({ field }) => field),
    order: order === undefined ? undefined : { field: order, isDown: isSame(way, 'desc') },
  };
}

export function designOf(cards: readonly Card[]): Design {
  const unread: Row[] = [];
  /** What the rows of the cards say. A row with nothing in it is only not written yet. */
  const readAll = <T>(card: Card, read: (row: Row) => T | undefined): T[] =>
    card.rows.flatMap((row) => {
      if (row.text.trim() === '') return [];
      const said = read(row);
      if (said === undefined) unread.push(row);
      return said ?? [];
    });
  const ofKind = (kind: CardKind): Card[] => cards.filter((card) => card.kind === kind);
  const tables = ofKind('table').map((card): Table => {
    const indexes = readAll(card, indexOf);
    return {
      id: card.id,
      name: card.text.trim(),
      indexes: indexes.toSorted((a, b) => Number(b.kind === 'table') - Number(a.kind === 'table')),
    };
  });
  const items = ofKind('item').map((card): Item => {
    const title = card.text.trim();
    const { name = title, home } =
      tables.length > 1 ? (/^(?<name>.+?)\s+in\s+(?<home>\S+)$/u.exec(title)?.groups ?? {}) : {};
    const table =
      tables.length > 1 ? tables.find((one) => isSame(one.name, home ?? '')) : tables[0];
    return { id: card.id, name, table, attributes: readAll(card, attributeOf) };
  });
  const reads = ofKind('reads').flatMap((card) => readAll(card, (row) => readOf(row, items)));
  return { tables, items, reads, unread };
}

export const saidBy = (pieces: readonly Piece[]): string =>
  pieces.map((one) => ('text' in one ? one.text : `{${one.field}}`)).join('');
export const attributeIn = ({ attributes }: Item, name: string): Attribute | undefined =>
  attributes.find((one) => one.name === name);
/** What can be asked of an item: its attributes, and what these are made of. */
export const fieldsOf = ({ attributes }: Item): ReadonlySet<string> =>
  new Set(
    attributes.flatMap(({ name, pieces }) => [
      name,
      ...pieces.flatMap((one) => ('field' in one ? [one.field] : [])),
    ]),
  );
/** The key of the table itself. */
export const mainOf = ({ indexes }: Table): Index | undefined =>
  indexes.find(({ kind }) => kind === 'table');
/** The type of an attribute that is a key: what its table says, or else one of the items. */
export function keyType(design: Design, table: Table, name: string): string {
  const said = table.indexes
    .flatMap(({ partition, sort }) => [...partition, ...sort])
    .find((part) => part.name === name && part.type !== undefined)?.type;
  const found = design.items
    .filter((item) => item.table === table)
    .map((item) => attributeIn(item, name))
    .find((one) => one !== undefined && one.type !== '');
  return said ?? found?.type ?? 'S';
}
