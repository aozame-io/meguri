/** Writes a design for MongoDB for others: a script for `mongosh`, and tables of a document. */
import type { Card } from '../designs/speech';
import { hasField, type Collection, type Design, type Field, type Index } from './design';
import { shellObject } from './plan';

type Schema = {
  bsonType?: string | readonly string[];
  required?: string[];
  properties?: Record<string, Schema>;
  items?: Schema;
};
const bsonOf = (types: readonly string[]): Schema => {
  const [first] = types;
  if (first === undefined || types.includes('any')) return {};
  return { bsonType: types.length === 1 ? first : types };
};
const childrenOf = (fields: readonly Field[], before: string): string[] => [
  ...new Set(
    fields
      .filter(({ path }) => path.startsWith(before) && path !== before)
      .map(({ path }) => path.slice(before.length).split('.')[0] ?? ''),
  ),
];
function objectOf(fields: readonly Field[], before: string): Schema {
  const names = childrenOf(fields, before);
  const own = (name: string): Field | undefined =>
    fields.find(({ path }) => path === `${before}${name}`);
  const required = names.filter((name) => own(name)?.isRequired === true);
  return {
    ...(required.length === 0 ? {} : { required }),
    ...(names.length === 0
      ? {}
      : {
          properties: Object.fromEntries(
            names.map((name) => [name, valueOf(fields, `${before}${name}`, own(name))]),
          ),
        }),
  };
}
function valueOf(fields: readonly Field[], path: string, field: Field | undefined): Schema {
  const inner = objectOf(fields, `${path}.`);
  // What lies in it makes it an object, also when no row says so
  if (field === undefined) return { bsonType: 'object', ...inner };
  if (!field.isList) return { ...bsonOf(field.types), ...inner };
  const types = field.types.filter((type) => type !== 'array' && type !== 'null');
  const items = { ...bsonOf(types), ...inner };
  return {
    ...bsonOf(field.types.includes('null') ? ['array', 'null'] : ['array']),
    ...(Object.keys(items).length === 0 ? {} : { items }),
  };
}

const WAYS = { asc: '1', desc: '-1' } as const;
function indexLine(name: string, index: Index): string[] {
  const { parts, isUnique, isSparse, isPartial, expires } = index;
  const keys = shellObject(
    parts.map(({ path, way }) => [
      path,
      way === 'asc' || way === 'desc' ? WAYS[way] : JSON.stringify(way),
    ]),
  );
  const options = shellObject([
    ...(isUnique ? [['unique', 'true'] as const] : []),
    ...(isSparse ? [['sparse', 'true'] as const] : []),
    ...(expires === undefined ? [] : [['expireAfterSeconds', String(expires)] as const]),
    ...(isPartial ? [['partialFilterExpression', '{ /* … */ }'] as const] : []),
  ]);
  const line = `db.getCollection(${name}).createIndex(${keys}${options === '{}' ? '' : `, ${options}`});`;
  // Without its condition it would be another index
  return isPartial
    ? ['// Write the condition of this index, and take the “//” away.', `// ${line}`]
    : [line];
}
function collectionText(collection: Collection): string {
  const { name, fields, indexes } = collection;
  const said = JSON.stringify(name);
  const $jsonSchema = { bsonType: 'object', ...objectOf(fields, '') };
  const options =
    fields.length === 0 ? '' : `, ${JSON.stringify({ validator: { $jsonSchema } }, undefined, 2)}`;
  return [
    `db.createCollection(${said}${options});`,
    ...indexes
      .filter(({ parts }) => parts.every(({ path }) => hasField(collection, path)))
      .flatMap((index) => indexLine(said, index)),
  ].join('\n');
}
/** What makes the collections with their validators and indexes, for `mongosh`. */
export const scriptOf = ({ collections }: Design): string =>
  `${collections.map((one) => collectionText(one)).join('\n\n')}\n`;

/** The rows of each collection, as its card has them. */
export const collectionRows = (cards: readonly Card[]): string[][] =>
  cards
    .filter(({ kind }) => kind === 'collection')
    .flatMap(({ text, rows }) => rows.map((row, i) => [i === 0 ? text : '', row.text]));
