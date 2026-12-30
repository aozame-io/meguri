/** Designs for MongoDB in files: their lines, the text beside the drawing, the script, and what MongoDB tells of itself. */
import { expect, test } from 'bun:test';

import { cardsIn } from '../src/designs/cards';
import { leftOutOfDesign } from '../src/designs/later';
import {
  findingsIn,
  diagramFromText,
  readDiagram,
  withTold,
  writeDiagram,
  writeTold,
  type Line,
  type Page,
  type Thing,
} from '../src/index';
import { plain } from '../src/model';
import { mongoSpeech } from '../src/mongo/speech';
import { pageOf } from './dynamoShop';
import { MONGO_SHOP } from './mongoShop';

const linesOf = ({ things }: { things: readonly Thing[] }, as: string): Line[] =>
  things.filter((thing): thing is Line => thing.kind === 'line' && thing.means?.as === as);
const filesOf = (page: Page) => mongoSpeech.files(cardsIn(page, mongoSpeech));

test('the lines are there after reading, and stay the same when it is written and read again', async () => {
  const first = await readDiagram(MONGO_SHOP);
  expect(linesOf(pageOf(first), 'mongoAnswer')).toHaveLength(13);
  expect(linesOf(pageOf(first), 'mongoLink')).toHaveLength(2);
  const text = writeDiagram(first);
  expect(writeDiagram(await readDiagram(text))).toBe(text);
  const drawio = await readDiagram(writeDiagram(first, 'drawio'));
  expect(linesOf(pageOf(drawio), 'mongoAnswer')).toHaveLength(13);
});

test('the text follows the drawing, and the drawing the text', async () => {
  const first = await readDiagram(MONGO_SHOP);
  expect(writeTold(first)).toBe(MONGO_SHOP);
  const more = withTold(
    first,
    MONGO_SHOP.replace('  index lines', '  index status, orderedAt\n  index lines'),
  );
  const labels = linesOf(pageOf(more), 'mongoAnswer').map((line) => plain(line.text));
  expect(labels).not.toContain('COLLSCAN');
  expect(writeTold(more)).toContain('index status, orderedAt');
});

test('an AI is told what no index finds', async () => {
  const said = findingsIn(await readDiagram(MONGO_SHOP)).map((one) => one.text);
  expect(said.join('\n')).toContain('orders to send: no index finds this');
});

test('the script makes the collections with what the cards say', () => {
  const [script] = filesOf(pageOf(diagramFromText(MONGO_SHOP)));
  const text = script?.text ?? '';
  expect(text).toContain(
    'db.getCollection("orders").createIndex({ customerId: 1, orderedAt: -1 });',
  );
  expect(text).toContain(
    'db.getCollection("customers").createIndex({ email: 1 }, { unique: true });',
  );
  // What stands there is JSON, so that it can be read without running it
  const options = /createCollection\("orders", (?<json>\{[^;]*\})\);/u.exec(text)?.groups?.['json'];
  expect(JSON.parse(options ?? '')).toEqual({
    validator: {
      $jsonSchema: {
        bsonType: 'object',
        required: ['customerId'],
        properties: {
          _id: { bsonType: 'objectId' },
          customerId: { bsonType: 'objectId' },
          status: { bsonType: 'string' },
          orderedAt: { bsonType: 'date' },
          total: { bsonType: ['decimal', 'null'] },
          lines: {
            bsonType: 'array',
            items: {
              bsonType: 'object',
              properties: { productId: { bsonType: 'objectId' }, quantity: { bsonType: 'int' } },
            },
          },
        },
      },
    },
  });
});

const COLLECTIONS = JSON.stringify([
  {
    name: 'people',
    type: 'collection',
    options: {
      validator: {
        $jsonSchema: {
          bsonType: 'object',
          required: ['email'],
          properties: {
            email: { bsonType: 'string', pattern: '@' },
            address: {
              bsonType: 'object',
              required: ['city'],
              properties: { city: { bsonType: 'string' } },
            },
            pets: {
              bsonType: 'array',
              items: { bsonType: 'object', properties: { age: { bsonType: ['int', 'null'] } } },
            },
            'a:b': { bsonType: 'int' },
          },
        },
      },
    },
    indexes: [
      { v: 2, key: { _id: 1 }, name: '_id_' },
      { v: 2, key: { email: { $numberInt: '-1' } }, name: 'email_-1', unique: true },
      { v: 2, key: { _fts: 'text', _ftsx: 1 }, name: 't', weights: { 'address.city': 1 } },
      {
        v: 2,
        key: { seen: 1 },
        name: 'seen_1',
        expireAfterSeconds: 60,
        partialFilterExpression: {},
      },
    ],
  },
  { name: 'system.views', type: 'collection', indexes: [] },
]);
test('what MongoDB tells of its collections becomes a design', async () => {
  const diagram = await readDiagram(COLLECTIONS);
  expect(writeTold(diagram)).toBe(`mongodb

collection people
  _id: objectId
  email: string (required)
  address.city: string (required)
  pets: object[]
  pets.age: int | null
  index email desc (unique)
  index address.city text
  index seen (expires 60, partial)
`);
  expect(leftOutOfDesign(COLLECTIONS)).toEqual([
    ['pattern', 1],
    ['a:b', 1],
    ['partialFilterExpression', 1],
  ]);
});
