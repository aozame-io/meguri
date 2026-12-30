/** Designs for DynamoDB in files: the lines that belong to them, the text beside the drawing, and the JSON of AWS. */
import { expect, test } from 'bun:test';

import { cardsIn } from '../src/designs/cards';
import { dynamoDesign, dynamoSpeech } from '../src/dynamo/speech';
import { cloudFormationOf, createTableOf } from '../src/dynamo/write';
import {
  databaseOf,
  diagramFromText,
  readDiagram,
  withTold,
  writeDiagram,
  writeTold,
  type Line,
  type Page,
  type Thing,
} from '../src/index';
import { rawIn } from '../src/loose';
import { plain, richOf } from '../src/model';
import { pageOf, SHOP } from './dynamoShop';
import { thingId } from './ids';
import { open } from './toldEditor';

const designIn = (page: Page) => dynamoDesign(cardsIn(page, dynamoSpeech));
const answerLines = ({ things }: { things: readonly Thing[] }): Line[] =>
  things.filter(
    (thing): thing is Line => thing.means?.as === 'dynamoAnswer' && thing.kind === 'line',
  );

test('the lines are there after reading, and stay the same when it is written and read again', async () => {
  const first = await readDiagram(SHOP);
  expect(answerLines(pageOf(first)).map((line) => plain(line.text))).toEqual([
    'GetItem',
    ...Array.from({ length: 5 }, () => 'Query'),
    'Query + GetItem',
    'Scan',
    'Query + sort',
    'Query + filter',
  ]);
  const text = writeDiagram(first);
  const again = await readDiagram(text);
  expect(writeDiagram(again)).toBe(text);
  const drawio = await readDiagram(writeDiagram(first, 'drawio'));
  expect(answerLines(pageOf(drawio))).toHaveLength(10);
  expect(designIn(pageOf(drawio)).items.map(({ name }) => name)).toEqual([
    'Customer',
    'Order',
    'Line',
  ]);
});

test('the text follows the drawing, and the drawing the text', async () => {
  const first = await readDiagram(SHOP);
  expect(writeTold(first)).toBe(SHOP);
  const renamed = (thing: Thing): Thing =>
    thing.kind === 'shape' && plain(thing.text) === 'name: S'
      ? { ...thing, text: richOf('fullName: S') }
      : thing;
  const edited = {
    ...first,
    pages: first.pages.map((page) => ({ ...page, things: page.things.map(renamed) })),
  };
  expect(writeTold(edited)).toBe(SHOP.replace('  name: S', '  fullName: S'));
  const more = withTold(
    first,
    SHOP.replace('KEYS_ONLY', 'ALL').replace('GSI2: status', 'GSI2: productId'),
  );
  const [was, now] = [first, more].map((one) => pageOf(one));
  const idOf = (page: ReturnType<typeof pageOf> | undefined, name: string) =>
    page?.things.find((thing) => thing.kind === 'shape' && plain(thing.text) === name)?.id;
  expect(idOf(now, 'Order')).toBe(idOf(was, 'Order') ?? expect.unreachable());
  expect(writeTold(more)).toContain('GSI2: productId, orderedAt (ALL)');
});

const TEMPLATE = {
  AWSTemplateFormatVersion: '2010-09-09',
  Resources: {
    ShopTable: {
      Type: 'AWS::DynamoDB::Table',
      Properties: {
        TableName: 'Shop',
        BillingMode: 'PAY_PER_REQUEST',
        AttributeDefinitions: [
          { AttributeName: 'PK', AttributeType: 'S' },
          { AttributeName: 'SK', AttributeType: 'S' },
          { AttributeName: 'at', AttributeType: 'N' },
        ],
        KeySchema: [
          { AttributeName: 'PK', KeyType: 'HASH' },
          { AttributeName: 'SK', KeyType: 'RANGE' },
        ],
        GlobalSecondaryIndexes: [
          {
            IndexName: 'Back',
            KeySchema: [
              { AttributeName: 'SK', KeyType: 'HASH' },
              { AttributeName: 'at', KeyType: 'RANGE' },
            ],
            Projection: { ProjectionType: 'INCLUDE', NonKeyAttributes: ['name', 'total'] },
          },
        ],
        LocalSecondaryIndexes: [
          {
            IndexName: 'Late',
            KeySchema: [
              { AttributeName: 'PK', KeyType: 'HASH' },
              { AttributeName: 'at', KeyType: 'RANGE' },
            ],
            Projection: { ProjectionType: 'KEYS_ONLY' },
          },
        ],
      },
    },
  },
};
test('a template of CloudFormation comes back as it was', async () => {
  const drawing = await readDiagram(JSON.stringify(TEMPLATE));
  expect(writeTold(drawing)).toContain(
    'table Shop\n  key: PK, SK\n  Back: SK, at: N (INCLUDE name, total)\n  local Late: PK, at: N (KEYS_ONLY)',
  );
  const design = designIn(pageOf(drawing));
  expect(JSON.parse(cloudFormationOf(design))).toEqual(TEMPLATE);
  // What `create-table` takes and `describe-table` gives is read as well
  const [table] = design.tables;
  if (table === undefined) throw new Error('no table');
  const input = createTableOf(design, table);
  const described = JSON.stringify({ Table: { ...rawIn(JSON.parse(input)), ItemCount: 3 } });
  const both = await Promise.all([input, described].map(async (text) => readDiagram(text)));
  both.forEach((one) => {
    expect(writeTold(one)).toBe(writeTold(drawing));
  });
});

test('no card of a design is a table of SQL', () => {
  expect(databaseOf(diagramFromText(SHOP)).tables).toEqual([]);
});

test('the lines go with their rows when these change places in the list', async () => {
  const { editor, commands, things } = open(await readDiagram(SHOP));
  const [first] = answerLines({ things: things() });
  const before = first?.via;
  commands.stepEntry(first?.from.thing ?? thingId(''), 1);
  const after = answerLines({ things: things() });
  const moved = after.find(({ from }) => from.thing === first?.from.thing);
  expect(moved?.via).not.toEqual(before);
  const again = await readDiagram(writeDiagram(editor.diagram()));
  expect(answerLines(pageOf(again)).map(({ via }) => via)).toEqual(after.map(({ via }) => via));
});

test('words that are replaced in all of the drawing leave it as it opens again', async () => {
  const { editor, commands } = open(await readDiagram(SHOP));
  // No key finds it by that, so the whole table is read
  expect(commands.replaceAll('by status', 'by size')).toBe(1);
  const said = (page: { things: readonly Thing[] }) =>
    answerLines(page).map(({ text, look, to }) => [plain(text), look.stroke, to.thing]);
  const again = await readDiagram(writeDiagram(editor.diagram()));
  expect(said(pageOf(again))).toEqual(said(pageOf(editor.diagram())));
  expect(said(pageOf(again)).filter(([label]) => label === 'Scan')).toHaveLength(2);
});
