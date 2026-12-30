/** What the cards, the lines and the text of a design have to know of DynamoDB. */
import type { ThingId } from '../brands';
import type { Card, Speech, Way } from '../designs/speech';
import { DYNAMO_SAID, dynamoProblemsIn } from './checks';
import { designOf, type Design, type Read } from './design';
import { dynamoFromFile } from './json';
import { answersTo, type Answer } from './plan';
import { cloudFormationOf, createTableOf, dynamoSheet } from './write';

const known = new WeakMap<readonly Card[], Design>();
export function dynamoDesign(cards: readonly Card[]): Design {
  const found = known.get(cards) ?? designOf(cards);
  known.set(cards, found);
  return found;
}

const NAMES = { get: 'GetItem', query: 'Query', scan: 'Scan' } as const;
/** `Query`, `Query + filter`, `Query + sort`. */
export function answerLabel({ how, costs }: Answer): string {
  const more = [
    ...(costs.includes('filter') || costs.includes('others') ? ['filter'] : []),
    ...(costs.includes('order') ? ['sort'] : []),
    ...(costs.includes('partial') ? ['GetItem'] : []),
  ];
  return [NAMES[how], ...more].join(' + ');
}
function wayOf(read: Read, answer: Answer): Way {
  const { how, costs, index, table, keys } = answer;
  return {
    id: read.id,
    name: read.name,
    of: [...read.items.map(({ name }) => name), ...read.strangers].join(', '),
    by: [...read.given, ...read.ranges.map((field) => `${field}..`)].join(', '),
    // What it reads is not there yet, so nobody knows how it is found
    label: read.strangers.length > 0 ? '' : answerLabel(answer),
    look: how === 'scan' ? 'lost' : costs.length > 0 ? 'costly' : 'good',
    card: read.strangers.length > 0 ? undefined : table?.id,
    target: index?.id,
    place: index === undefined || index.name === '' ? (table?.name ?? '') : index.name,
    keys,
  };
}
const waysIn = (cards: readonly Card[]): Way[] =>
  answersTo(dynamoDesign(cards)).map((answer) => wayOf(answer.read, answer));
function besideIn(cards: readonly Card[]): [ThingId, ThingId][] {
  const design = dynamoDesign(cards);
  const [firstTable] = design.tables;
  if (firstTable === undefined) return [];
  const ways = waysIn(cards);
  return [
    ...cards
      .filter(({ kind }) => kind === 'reads')
      .flatMap((card) => {
        const rows = new Set(card.rows.map(({ id }) => id));
        const tables = new Set(ways.flatMap((way) => (rows.has(way.id) ? (way.card ?? []) : [])));
        const all = tables.size === 0 ? [firstTable.id] : [...tables];
        return all.map((id): [ThingId, ThingId] => [card.id, id]);
      }),
    ...design.items.map(({ id, table = firstTable }): [ThingId, ThingId] => [table.id, id]),
  ];
}

const fileOf = (title: string, text: string) => ({
  title,
  end: 'json',
  type: 'application/json',
  text,
});

export const dynamoSpeech: Speech = {
  name: 'dynamo',
  header: 'dynamodb',
  meant: { reads: 'dynamoReads', table: 'dynamoTable', item: 'dynamoItem' },
  looks: {
    reads: { fill: '#d6e8fb', stroke: '#1f5fbf' },
    table: { fill: '#e6defa', stroke: '#6b3fc4' },
    item: { fill: '#d8f0dc', stroke: '#1e7a3c' },
  },
  titles: { reads: 'Access patterns' },
  answer: 'dynamoAnswer',
  close: 'item',
  ways: waysIn,
  beside: besideIn,
  problems: (cards) => dynamoProblemsIn(dynamoDesign(cards)),
  said: DYNAMO_SAID,
  fromFile: dynamoFromFile,
  newKind: 'item',
  freshRows: (cards) => {
    const [main] = dynamoDesign(cards).tables[0]?.indexes ?? [];
    return [...(main?.partition ?? []), ...(main?.sort ?? [])].map(
      ({ name }) => `${name} = ITEM#{id}`,
    );
  },
  firstAsk: (cards) => {
    const [item] = dynamoDesign(cards).items;
    const pieces = item?.attributes.flatMap((one) => one.pieces) ?? [];
    const field = pieces.find((one) => 'field' in one)?.field;
    return field === undefined ? (item?.name ?? '') : `${item?.name ?? ''} by ${field}`;
  },
  files: (cards) => {
    const design = dynamoDesign(cards);
    return [
      fileOf('CloudFormation (JSON)', cloudFormationOf(design)),
      // Each `aws` command makes one table
      ...design.tables.map((table) =>
        fileOf(
          `aws dynamodb create-table --cli-input-json (${table.name})`,
          createTableOf(design, table),
        ),
      ),
    ];
  },
  sheet: (cards, titles, notesOf) =>
    dynamoSheet(dynamoDesign(cards), titles, waysIn(cards), notesOf),
};
