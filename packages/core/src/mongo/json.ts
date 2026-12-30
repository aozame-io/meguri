/** Reads what MongoDB tells of its collections: their validators and indexes. */
import { isMongoFile } from '../designs/known';
import type { FromFile } from '../designs/speech';
import { isRaw, listIn, numberIn, rawIn, rawsIn, textIn, type Raw } from '../loose';

/** Numbers are written as `{"$numberInt": "1"}` by some tools of MongoDB. */
function countIn(value: unknown): number | undefined {
  const raw = rawIn(value);
  const own = isRaw(value)
    ? (raw['$numberInt'] ?? raw['$numberLong'] ?? raw['$numberDouble'])
    : value;
  const found = numberIn(own, Number.NaN);
  return Number.isNaN(found) ? undefined : found;
}
/** Types of JSON Schema that have another name in BSON. */
const JSON_TYPES: Readonly<Record<string, string>> = { boolean: 'bool', integer: 'int' };
const typesIn = (schema: Raw): string[] => {
  const said = schema['bsonType'] ?? schema['type'];
  const all = textIn(said) === undefined ? (listIn(said) ?? []) : [said];
  return all.flatMap((one) => textIn(one) ?? []).map((one) => JSON_TYPES[one] ?? one);
};
/** What a row has no place for, as it would be read as something else. */
const isWritable = (name: string): boolean => name !== '' && !/[:：,、()\n]|^\s|\s$/u.test(name);
const KNOWN = new Set(['bsonType', 'type', 'properties', 'required', 'items', 'title']);

type Notes = Map<string, number>;
const note = (left: Notes, what: string): void => {
  left.set(what, (left.get(what) ?? 0) + 1);
};
/** `object[]`, `string | null`. */
function saidTypes(schema: Raw): string {
  const types = typesIn(schema);
  if (types.length === 0) return 'any';
  const inner = typesIn(rawIn(schema['items']));
  const items = (inner.length === 0 ? ['any'] : inner).map((type) => `${type}[]`);
  return types.map((type) => (type === 'array' ? items.join(' | ') : type)).join(' | ');
}
function fieldRows(schema: Raw, before: string, left: Notes): string[] {
  const required = new Set((listIn(schema['required']) ?? []).flatMap((one) => textIn(one) ?? []));
  const rows: string[] = [];
  Object.entries(rawIn(schema['properties'])).forEach(([name, value]) => {
    if (!isWritable(name)) {
      note(left, name);
      return;
    }
    const own = rawIn(value);
    Object.keys(own)
      .filter((key) => !KNOWN.has(key))
      .forEach((key) => {
        note(left, key);
      });
    const path = `${before}${name}`;
    const inner = typesIn(own).includes('array') ? rawIn(own['items']) : own;
    const within = fieldRows(inner, `${path}.`, left);
    const type = saidTypes(own);
    // `address.city` says already that there is an `address`
    const isSaid = type === 'object' && within.length > 0 && !required.has(name);
    if (!isSaid) rows.push(`${path}: ${type}${required.has(name) ? ' (required)' : ''}`);
    rows.push(...within);
  });
  return rows;
}
const INDEX_WAYS = new Set(['text', 'hashed', '2dsphere', '2d']);
/** What stands in each index and says nothing about it, and what is told by the row. */
const INDEX_KNOWN = new Set(
  'v key name ns unique sparse expireAfterSeconds background weights default_language language_override textIndexVersion 2dsphereIndexVersion'.split(
    ' ',
  ),
);
function indexRow(index: Raw, left: Notes): string | undefined {
  const parts = Object.entries(rawIn(index['key'])).flatMap(([path, value]): string[] => {
    // The words of a text index are kept with their weights
    if (path === '_ftsx') return [];
    if (path === '_fts') return Object.keys(rawIn(index['weights'])).map((one) => `${one} text`);
    const way = textIn(value);
    if (way !== undefined) return [`${path} ${way}`];
    return [(countIn(value) ?? 1) < 0 ? `${path} desc` : path];
  });
  if (parts.join(',') === '_id') return undefined;
  const isKnown = Object.values(rawIn(index['key'])).every(
    (value) => textIn(value) === undefined || INDEX_WAYS.has(String(value)),
  );
  if (
    parts.length === 0 ||
    !isKnown ||
    !Object.keys(rawIn(index['key'])).every((one) => isWritable(one))
  ) {
    note(left, textIn(index['name']) ?? 'index');
    return undefined;
  }
  Object.keys(index)
    .filter((key) => !INDEX_KNOWN.has(key))
    .forEach((key) => {
      note(left, key);
    });
  const expires = countIn(index['expireAfterSeconds']);
  const options = [
    ...(index['unique'] === true ? ['unique'] : []),
    ...(index['sparse'] === true ? ['sparse'] : []),
    ...(expires === undefined ? [] : [`expires ${String(Math.trunc(expires))}`]),
    ...(index['partialFilterExpression'] === undefined ? [] : ['partial']),
  ];
  return `index ${parts.join(', ')}${options.length === 0 ? '' : ` (${options.join(', ')})`}`;
}

export function mongoFromFile(file: unknown): FromFile | undefined {
  if (!isMongoFile(file)) return undefined;
  const left: Notes = new Map();
  const all = isRaw(file) ? [file] : rawsIn(file);
  const cards = all.flatMap((one, i) => {
    const name =
      textIn(one['name']) ?? textIn(one['collectionName']) ?? `collection${String(i + 1)}`;
    if (name.startsWith('system.') || !Array.isArray(one['indexes'])) return [];
    const options = rawIn(one['options']);
    const validator = rawIn(options['validator']);
    [
      ...Object.keys(options).filter((key) => key !== 'validator' && key !== 'uuid'),
      ...Object.keys(validator).filter((key) => key !== '$jsonSchema'),
    ].forEach((key) => {
      note(left, key);
    });
    const fields = fieldRows(rawIn(validator['$jsonSchema']), '', left);
    const rows = [
      ...(fields.some((row) => row.startsWith('_id:')) ? [] : ['_id: objectId']),
      ...fields,
      ...rawsIn(one['indexes']).flatMap((index) => indexRow(index, left) ?? []),
    ];
    return [[`collection ${name}`, ...rows.map((row) => `  ${row}`)].join('\n')];
  });
  return { text: `${['mongodb', ...cards].join('\n\n')}\n`, left };
}
