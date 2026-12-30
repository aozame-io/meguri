/** A design for DynamoDB as others take it: a template of CloudFormation, the input of `create-table`, or a document. */
import { cell, tableOf, waysTable } from '../designs/sheet';
import type { DesignTitles, Way } from '../designs/speech';
import {
  fieldsOf,
  keyType,
  saidBy,
  type Design,
  type Index,
  type Item,
  type Projection,
  type Table,
} from './design';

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

/** What is read and how, and what the items hold. `notes` says of each what is wrong with it. */
export function dynamoSheet(
  design: Design,
  titles: DesignTitles,
  ways: readonly Way[],
  notesOf: (read: string) => string,
): string {
  const { tables, items } = design;
  const keyNames = [
    ...new Set(
      tables.flatMap(({ indexes }) =>
        indexes.flatMap(({ partition, sort }) => [...partition, ...sort].map(({ name }) => name)),
      ),
    ),
  ];
  const heldBy = (item: Item): readonly string[] => [
    item.name,
    ...keyNames.map((name) => {
      const found = item.attributes.find((one) => one.name === name);
      return found === undefined ? '' : saidBy(found.pieces);
    }),
    [...fieldsOf(item)].filter((name) => !keyNames.includes(name)).join(', '),
  ];
  const { item, fields } = titles;
  return `${[
    `# ${tables.map(({ name }) => cell(name)).join(', ')}`,
    `## ${titles.reads}`,
    waysTable(ways, titles, notesOf),
    `## ${titles.items}`,
    tableOf([item, ...keyNames.map(cell), fields], items.map(heldBy)),
  ].join('\n\n')}\n`;
}
