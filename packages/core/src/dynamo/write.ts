/** A design for DynamoDB as others take it: a template of CloudFormation, the input of `create-table`, or a document. */
import type { ThingId } from '../brands';
import {
  fieldsOf,
  keyType,
  saidBy,
  type Design,
  type Index,
  type Item,
  type Projection,
  type Read,
  type Table,
} from './design';
import { answerTo } from './plan';

const partsOf = ({ partition, sort }: Index) => [
  ...partition.map(({ name }) => ({ AttributeName: name, KeyType: 'HASH' })),
  ...sort.map(({ name }) => ({ AttributeName: name, KeyType: 'RANGE' })),
];
const projected = (projection: Projection) =>
  typeof projection === 'string'
    ? { ProjectionType: projection }
    : { ProjectionType: 'INCLUDE', NonKeyAttributes: projection };

/** What both AWS commands and templates call the parts of a table. */
function tableInput(design: Design, table: Table): Readonly<Record<string, unknown>> {
  const ofKind = (kind: Index['kind']): Index[] => table.indexes.filter((one) => one.kind === kind);
  const named = (index: Index) => ({
    IndexName: index.name,
    KeySchema: partsOf(index),
    Projection: projected(index.projection),
  });
  const [main] = ofKind('table');
  const [globals, locals] = [ofKind('global'), ofKind('local')].map((all) => all.map(named));
  const names = new Set(
    table.indexes.flatMap(({ partition, sort }) => [...partition, ...sort].map(({ name }) => name)),
  );
  return {
    TableName: table.name,
    BillingMode: 'PAY_PER_REQUEST',
    AttributeDefinitions: [...names].map((name) => ({
      AttributeName: name,
      AttributeType: keyType(design, table, name),
    })),
    KeySchema: main === undefined ? [] : partsOf(main),
    ...(globals?.length === 0 ? {} : { GlobalSecondaryIndexes: globals }),
    ...(locals?.length === 0 ? {} : { LocalSecondaryIndexes: locals }),
  };
}
const json = (value: unknown): string => `${JSON.stringify(value, undefined, 2)}\n`;
export const createTableOf = (design: Design, table: Table): string =>
  json(tableInput(design, table));

/** The name of a table in a template, where only letters and digits may be. */
function logicalNames(tables: readonly Table[]): string[] {
  const names: string[] = [];
  tables.forEach(({ name }, i) => {
    const plain = name
      .split(/[^A-Za-z0-9]+/u)
      .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
      .join('');
    const own = plain === '' ? `Table${String(i + 1)}` : plain.replace(/(?:Table)?$/u, 'Table');
    names.push(names.includes(own) ? `${own}${String(i + 1)}` : own);
  });
  return names;
}
export function cloudFormationOf(design: Design): string {
  const names = logicalNames(design.tables);
  const resources = design.tables.map((table, i) => [
    names[i],
    { Type: 'AWS::DynamoDB::Table', Properties: tableInput(design, table) },
  ]);
  return json({
    AWSTemplateFormatVersion: '2010-09-09',
    Resources: Object.fromEntries(resources) as unknown,
  });
}

/** What the columns of the document are called, and what stands in them. */
export type DynamoTitles = Readonly<
  Record<'reads' | 'read' | 'item' | 'by' | 'way' | 'keys' | 'notes' | 'items' | 'fields', string>
>;
const cell = (text: string): string => text.replaceAll(/[\\|*`<[\]]/gu, String.raw`\$&`);
const row = (cells: readonly string[]): string => `| ${cells.join(' | ')} |`;
const tableOf = (head: readonly string[], rows: readonly (readonly string[])[]): string =>
  [row(head), row(head.map(() => '---')), ...rows.map((one) => row(one.map(cell)))].join('\n');

/** What is read and how, and what the items hold. `notes` says of each what is wrong with it. */
export function dynamoSheet(
  design: Design,
  titles: DynamoTitles,
  label: (read: ThingId) => string,
  notes: (read: ThingId) => string,
): string {
  const { tables, items, reads } = design;
  const keyNames = [
    ...new Set(
      tables.flatMap(({ indexes }) =>
        indexes.flatMap(({ partition, sort }) => [...partition, ...sort].map(({ name }) => name)),
      ),
    ),
  ];
  const patternOf = (read: Read): readonly string[] => {
    const { index, keys, table } = answerTo(design, read);
    const place = index === undefined || index.name === '' ? (table?.name ?? '') : index.name;
    return [
      read.name,
      [...read.items.map(({ name }) => name), ...read.strangers].join(', '),
      [...read.given, ...read.ranges.map((field) => `${field}..`)].join(', '),
      [place, label(read.id)].filter((part) => part !== '').join(': '),
      keys,
      notes(read.id),
    ];
  };
  const heldBy = (item: Item): readonly string[] => [
    item.name,
    ...keyNames.map((name) => {
      const found = item.attributes.find((one) => one.name === name);
      return found === undefined ? '' : saidBy(found.pieces);
    }),
    [...fieldsOf(item)].filter((name) => !keyNames.includes(name)).join(', '),
  ];
  const { read, item, by, way, keys, notes: said, fields } = titles;
  return `${[
    `# ${tables.map(({ name }) => cell(name)).join(', ')}`,
    `## ${titles.reads}`,
    tableOf([read, item, by, way, keys, said], reads.map(patternOf)),
    `## ${titles.items}`,
    tableOf([item, ...keyNames.map(cell), fields], items.map(heldBy)),
  ].join('\n\n')}\n`;
}
