/** Designs for DynamoDB: how each thing is read, and what is not right. */
import { expect, test } from 'bun:test';

import { cardsIn } from '../src/designs/cards';
import { dynamoProblemsIn } from '../src/dynamo/checks';
import { answersTo } from '../src/dynamo/plan';
import { answerLabel, dynamoDesign, dynamoSpeech } from '../src/dynamo/speech';
import { diagramFromText } from '../src/index';
import { pageOf, SHOP } from './dynamoShop';

const designFrom = (text: string) =>
  dynamoDesign(cardsIn(pageOf(diagramFromText(text)), dynamoSpeech));
const waysIn = (text: string) =>
  answersTo(designFrom(text)).map((one) => [
    one.read.name,
    answerLabel(one),
    one.index?.name ?? '-',
    one.keys,
  ]);
const kindsIn = (text: string) =>
  dynamoProblemsIn(designFrom(text)).map(({ kind, names }) => ({ kind, names }));
test('each access pattern goes to the key or the index that finds it', () => {
  expect(waysIn(SHOP)).toEqual([
    ['profile', 'GetItem', '', 'PK = CUSTOMER#{customerId} AND SK = PROFILE'],
    ['by e-mail', 'Query', 'GSI1', 'GSI1PK = EMAIL#{email} AND GSI1SK = CUSTOMER'],
    ['newest orders', 'Query', '', 'PK = CUSTOMER#{customerId} AND begins_with(SK, ORDER#)'],
    [
      'orders of a time',
      'Query',
      '',
      'PK = CUSTOMER#{customerId} AND SK BETWEEN ORDER#{orderedAt from} AND ORDER#{orderedAt to}',
    ],
    ['customer with orders', 'Query', '', 'PK = CUSTOMER#{customerId}'],
    ['order with lines', 'Query', 'GSI1', 'GSI1PK = ORDER#{orderId}'],
    ['open orders', 'Query + GetItem', 'GSI2', 'status = {status}'],
    ['lines of a product', 'Scan', '-', ''],
    [
      'orders by total',
      'Query + sort',
      '',
      'PK = CUSTOMER#{customerId} AND begins_with(SK, ORDER#)',
    ],
    [
      'cheap orders',
      'Query + filter',
      '',
      'PK = CUSTOMER#{customerId} AND begins_with(SK, ORDER#)',
    ],
  ]);
});

test('items of another kind between them are told of', () => {
  const text = `dynamodb
reads
  all of a customer: Customer by id
table Shop
  key: id, at
item Customer
  id: S
  at = {name}
item Order
  id = {id}
  at = {orderedAt}`;
  expect(waysIn(text)).toEqual([['all of a customer', 'Query + filter', '', 'id = {id}']]);
  expect(kindsIn(text)).toEqual([{ kind: 'others', names: ['all of a customer', ''] }]);
});

test('a global index can have several attributes in its keys', () => {
  const text = `dynamodb
reads
  matches of a round: Match by tournament, region, round
  matches of a bracket: Match by tournament, region, bracket
  half a key: Match by tournament
table Matches
  key: matchId
  Rounds: tournament + region, round + bracket
item Match
  matchId: S
  tournament: S
  region: S
  round: S
  bracket: S`;
  expect(waysIn(text)).toEqual([
    [
      'matches of a round',
      'Query',
      'Rounds',
      'tournament = {tournament} AND region = {region} AND round = {round}',
    ],
    // The parts of a sort key are asked for from the left
    [
      'matches of a bracket',
      'Query + filter',
      'Rounds',
      'tournament = {tournament} AND region = {region}',
    ],
    ['half a key', 'Scan', '-', ''],
  ]);
});

test('what is not right is told', () => {
  const text = `dynamodb
reads
  strange: Nobody by id
  unknown: Score by nickname
  best: Score by game sorted points desc
  what
table S
  key: PK, SK
  local Late: other, at
item Score
  PK = GAME#{game}
  SK = SCORE#{points}
  points: N
item Setting
  PK = SETTING
  SK = NAME#{name}
item Twin
  PK = GAME#{game}
  SK = SCORE#{points}
item Half
  PK = HALF#{id}`;
  const found = kindsIn(text);
  expect(found).toContainEqual({ kind: 'unread', names: ['what'] });
  expect(found).toContainEqual({ kind: 'badName', names: ['S'] });
  expect(found).toContainEqual({ kind: 'localKey', names: ['Late'] });
  expect(found).toContainEqual({ kind: 'noItem', names: ['strange', 'Nobody'] });
  expect(found).toContainEqual({ kind: 'noField', names: ['unknown', 'nickname'] });
  expect(found).toContainEqual({ kind: 'numberInText', names: ['best', 'points'] });
  expect(found).toContainEqual({ kind: 'onePartition', names: ['Setting', 'SETTING'] });
  expect(found).toContainEqual({ kind: 'sameKey', names: ['Twin', 'Score'] });
  expect(found).toContainEqual({ kind: 'noKeyValue', names: ['Half', 'SK'] });
});
