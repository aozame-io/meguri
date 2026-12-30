/** Designs for MongoDB: how each thing is found, and what is not right. */
import { describe, expect, test } from 'bun:test';

import { cardsIn } from '../src/designs/cards';
import { diagramFromText } from '../src/index';
import { mongoSpeech } from '../src/mongo/speech';
import { pageOf } from './dynamoShop';
import { MONGO_SHOP } from './mongoShop';

const cardsOf = (text: string) => cardsIn(pageOf(diagramFromText(text)), mongoSpeech);
const waysIn = (text: string) =>
  mongoSpeech.ways(cardsOf(text)).map(({ name, label, place }) => [name, label, place]);
const kindsIn = (text: string) =>
  mongoSpeech.problems(cardsOf(text)).map(({ kind, names }) => [kind, names.join(' / ')]);
const rowsOf = (name: string, rows: readonly string[]): string =>
  [`collection ${name}`, ...rows].join('\n  ');
/** What one search does with one index. */
const wayWith = (asked: string, ...indexes: readonly string[]): string | undefined =>
  waysIn(
    [
      'mongodb',
      `reads\n  it: things ${asked}`,
      rowsOf('things', [
        ...['a', 'b', 'c', 'd'].map((name) => `${name}: int`),
        'list: object[]',
        'list.x: int',
        'other: int[]',
        ...indexes.map((index) => `index ${index}`),
      ]),
    ].join('\n'),
  )[0]?.[1];

test('each access pattern goes to the index that finds it', () => {
  const own = 'orders (customerId, orderedAt desc)';
  expect(waysIn(MONGO_SHOP)).toEqual([
    ['a customer', '_id', 'customers'],
    ['by e-mail', 'IXSCAN', 'customers (email)'],
    ['newest orders', 'IXSCAN', own],
    ['oldest orders', 'IXSCAN', own],
    ['orders of a time', 'IXSCAN', own],
    ['open orders', 'IXSCAN + filter', own],
    ['orders to send', 'COLLSCAN', 'orders'],
    ['cheap orders', 'IXSCAN + filter', own],
    ['orders by total', 'IXSCAN + sort', own],
    ['orders of a product', 'IXSCAN', 'orders (lines.productId)'],
    ['order with customer', '_id + $lookup', 'orders'],
    ['customer with orders', 'IXSCAN + $lookup', 'customers (email)'],
    ['customer with reviews', '_id + $lookup (COLLSCAN)', 'customers'],
  ]);
  expect(kindsIn(MONGO_SHOP)).toEqual([
    ['filter', 'open orders / status'],
    ['scan', 'orders to send'],
    ['filter', 'cheap orders / total'],
    ['order', 'orders by total / total'],
    ['lookupScan', 'customer with reviews / reviews'],
  ]);
});

describe('an index', () => {
  test.each<[string, string, string]>([
    ['by b, a', 'a, b', 'IXSCAN'],
    ['by b', 'a, b', 'COLLSCAN'],
    // The one in between is not known, so its entries are looked at
    ['by a, c', 'a, b, c', 'IXSCAN + filter'],
    ['by a, c.. sorted b', 'a, b, c', 'IXSCAN'],
    ['by a, c.. sorted d', 'a, b, c', 'IXSCAN + filter + sort'],
    ['by a, c.. sorted b', 'a, c, b', 'IXSCAN + sort'],
    ['by a.. sorted a desc', 'a', 'IXSCAN'],
    ['by a.. sorted b', 'a, b', 'IXSCAN + sort'],
    ['by a sorted b, c desc', 'a, b, c desc', 'IXSCAN'],
    ['by a sorted b desc, c', 'a, b, c desc', 'IXSCAN'],
    ['by a sorted b, c', 'a, b, c desc', 'IXSCAN + sort'],
    ['by a sorted a, b', 'a, b', 'IXSCAN'],
    // MongoDB sorts by a field that is the same in all, when the index does not have it
    ['by a, c sorted c', 'a, b', 'IXSCAN + filter + sort'],
    ['by a, b sorted c', 'a, b, c', 'IXSCAN'],
    ['sorted a, b', 'a, b, c', 'IXSCAN'],
    ['sorted b', 'a, b', 'COLLSCAN'],
    ['sorted a', 'a (sparse)', 'COLLSCAN'],
    ['by a', 'a (sparse)', 'IXSCAN'],
    ['by a', 'a (partial)', 'COLLSCAN'],
    ['by a', 'a hashed', 'IXSCAN'],
    ['by a..', 'a hashed', 'COLLSCAN'],
    ['by a', 'a text', 'COLLSCAN'],
    ['by a, b', 'a (unique)', 'IXSCAN'],
    ['by list.x', 'list.x', 'IXSCAN'],
    ['sorted list.x', 'list.x', 'IXSCAN'],
    ['by list.x.. sorted list.x', 'list.x', 'IXSCAN + sort'],
    ['sorted _id desc', 'a', '_id'],
  ])('%s with (%s): %s', (asked, index, label) => {
    expect(wayWith(asked, index)).toBe(label);
  });

  test('that does the most is chosen', () => {
    expect(wayWith('by a sorted b', 'a', 'a, c', 'a, b')).toBe('IXSCAN');
  });
});

test('says what MongoDB would refuse, and what is of no use', () => {
  const text = [
    'mongodb',
    'reads\n  it: things by nothing\n  other: strangers by _id\n  both: things + others by _id\n  ???',
    rowsOf('things', [
      'a: int',
      'a: words',
      'at: date',
      'list: object[]',
      'list.inner: int[]',
      'list.x: int',
      'other: int[]',
      'to: objectId -> nobody',
      'index a',
      'index a, at',
      'index a desc, at desc',
      'index list.inner, list.x',
      'index list.x, other',
      'index other hashed',
      'index at (expires 3600)',
      'index a (expires 60)',
      'index missing',
      'index a (quickly)',
    ]),
    rowsOf('others', ['_id: objectId']),
    'collection system.views',
  ].join('\n');
  expect(kindsIn(text)).toEqual([
    ['unread', 'index a (quickly)'],
    ['unread', '???'],
    ['sameName', 'a'],
    ['badType', 'a / words'],
    ['noCollection', 'to / nobody'],
    ['spare', 'a / a, at'],
    ['spare', 'a desc, at desc / a, at'],
    ['twoLists', 'list.x, other'],
    ['hashed', 'other hashed'],
    ['expires', 'a'],
    ['noField', 'missing / missing'],
    ['badName', 'system.views'],
    ['noField', 'it / nothing'],
    ['noCollection', 'other / strangers'],
    ['noReference', 'both / others'],
  ]);
});
