/** What the cards, the lines and the text of a design have to know of MongoDB. */
import type { ThingId } from '../brands';
import { waysTable, cell, tableOf } from '../designs/sheet';
import type { Card, Speech, Way } from '../designs/speech';
import { MONGO_SAID, mongoProblemsIn } from './checks';
import { designOf, type Design } from './design';
import { mongoFromFile } from './json';
import { answerLabel, answersTo, commandFor } from './plan';
import { collectionRows, scriptOf } from './write';

const known = new WeakMap<readonly Card[], Design>();
function mongoDesign(cards: readonly Card[]): Design {
  const found = known.get(cards) ?? designOf(cards);
  known.set(cards, found);
  return found;
}
const waysIn = (cards: readonly Card[]): Way[] =>
  answersTo(mongoDesign(cards)).map((answer): Way => {
    const { read, how, costs, collection, index } = answer;
    const isKnown = collection !== undefined && read.strangers.length === 0;
    const own = collection?.fields.find(({ path }) => path === '_id');
    const isLost = how === 'scan' || costs.includes('lookupScan');
    return {
      id: read.id,
      name: read.name,
      of: [...read.collections.map(({ name }) => name), ...read.strangers].join(', '),
      by: [...read.given, ...read.ranges.map((path) => `${path}..`)].join(', '),
      label: isKnown ? answerLabel(answer) : '',
      look: isLost ? 'lost' : costs.length > 0 ? 'costly' : 'good',
      card: isKnown ? collection.id : undefined,
      target: how === 'id' ? own?.id : index?.id,
      place: [
        collection?.name ?? '',
        ...(index === undefined
          ? []
          : [
              `(${index.parts.map(({ path, way }) => (way === 'asc' ? path : `${path} ${way}`)).join(', ')})`,
            ]),
      ].join(' '),
      keys: isKnown ? commandFor(read) : '',
    };
  });
/** From each field that refers to a collection to the title of that. */
function linksIn(cards: readonly Card[]): { from: ThingId; to: ThingId }[] {
  const { collections } = mongoDesign(cards);
  return collections.flatMap(({ fields }) =>
    fields.flatMap(({ id, refersTo }) => {
      const to = collections.find(({ name }) => name === refersTo);
      return to === undefined ? [] : [{ from: id, to: to.id }];
    }),
  );
}

export const mongoSpeech: Speech = {
  name: 'mongo',
  header: 'mongodb',
  meant: { reads: 'mongoReads', collection: 'mongoCollection' },
  looks: {
    reads: { fill: '#d6e8fb', stroke: '#1f5fbf' },
    collection: { fill: '#d8f0dc', stroke: '#1e7a3c' },
  },
  titles: { reads: 'Access patterns' },
  answer: 'mongoAnswer',
  link: 'mongoLink',
  ways: waysIn,
  links: linksIn,
  beside: (cards) => {
    const [reads, collections] = [
      cards.filter(({ kind }) => kind === 'reads'),
      cards.filter(({ kind }) => kind === 'collection'),
    ];
    return reads.flatMap((left) =>
      collections.map((right): [ThingId, ThingId] => [left.id, right.id]),
    );
  },
  problems: (cards) => mongoProblemsIn(mongoDesign(cards)),
  said: MONGO_SAID,
  fromFile: mongoFromFile,
  newKind: 'collection',
  freshRows: () => ['_id: objectId'],
  firstAsk: (cards) => {
    const [first] = mongoDesign(cards).collections;
    const field = first?.fields.find(({ path }) => path !== '_id')?.path ?? '_id';
    return first === undefined ? '' : `${first.name} by ${field}`;
  },
  files: (cards) => [
    {
      title: 'mongosh (JavaScript)',
      end: 'js',
      type: 'text/javascript',
      text: scriptOf(mongoDesign(cards)),
    },
  ],
  sheet: (cards, titles, notesOf) =>
    `${[
      `# ${mongoDesign(cards)
        .collections.map(({ name }) => cell(name))
        .join(', ')}`,
      `## ${titles.reads}`,
      waysTable(waysIn(cards), titles, notesOf),
      `## ${titles.items}`,
      tableOf([titles.item, titles.fields], collectionRows(cards)),
    ].join('\n\n')}\n`,
};
