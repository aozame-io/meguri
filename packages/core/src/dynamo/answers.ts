/** The lines of a design for DynamoDB: from each row that says what is read to the key or the index that finds it. */
import { NO_THING, type ThingId } from '../brands';
import type { Box } from '../canvas/geometry';
import { newLine } from '../file/fresh';
import { arrowOf } from '../looks';
import { endAt, NO_ARROW, plain, richOf, type Line, type Page, type Thing } from '../model';
import { familyOf, placeOf } from '../shapes/place';
import { designIn } from './cards';
import { answersTo, type Answer } from './plan';

const LOOKS = {
  good: { stroke: '#1f5fbf', dash: [] },
  costly: { stroke: '#b45f06', dash: [3, 3] },
  /** Nothing but reading the whole table answers it. */
  lost: { stroke: '#c0303d', dash: [3, 3] },
} as const;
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

/** How wide a letter of a label is, about, and what is free beside it. */
const LETTER = 6;
const BESIDE = 24;
type Way = Pick<Line, 'from' | 'to' | 'via' | 'textBy'>;
type BoxOf = (id: ThingId) => Box | undefined;
/**
 * From the side of the row to the row of the key or the index, or to the title of the table when all of it is read. The
 * line first goes straight out of its row, as far as the longest of the labels: there no other line can lie on it.
 */
function wayOf(answer: Answer, boxOf: BoxOf, longest: number): Way | undefined {
  const { read, index, table } = answer;
  const target = index?.id ?? table?.id;
  const [row, card] = [boxOf(read.id), table && boxOf(table.id)];
  if (row === undefined || card === undefined || target === undefined) return undefined;
  const isLeft = row.x + row.width / 2 <= card.x + card.width / 2;
  const [from, to, sign] = isLeft ? [1, 0, 1] : [0, 1, -1];
  const gap = isLeft ? card.x - row.x - row.width : row.x - card.x - card.width;
  const out = Math.round(Math.max(0, Math.min(longest * LETTER + BESIDE, gap * 0.8)));
  return {
    from: endAt(read.id, { x: from, y: 0.5 }),
    to: endAt(target, { x: to, y: index === undefined ? 0.05 : 0.5 }),
    via: [{ x: row.x + from * row.width + sign * out, y: row.y + row.height / 2 }],
    textBy: { x: (sign * out) / 2, y: 0 },
  };
}
const isSameWay = (line: Line, way: Way): boolean =>
  JSON.stringify([line.from, line.to, line.via, line.textBy]) ===
  JSON.stringify([way.from, way.to, way.via, way.textBy]);
function drawn(line: Line, answer: Answer): Line {
  const label = answerLabel(answer);
  // What somebody made of it by hand stays, until it says something else
  if (plain(line.text) === label) return line;
  const { how, costs } = answer;
  const kind = how === 'scan' ? 'lost' : costs.length > 0 ? 'costly' : 'good';
  return { ...line, text: richOf(label), look: { ...line.look, ...LOOKS[kind] } };
}
function fresh(way: Way, parent: ThingId): Line {
  // Straight: lines that go around would share their ways, and nobody could tell which of them leads where
  const line = newLine(parent, way.from, way.to, 'straight');
  return {
    ...line,
    ...way,
    means: { as: 'dynamoAnswer' },
    end: arrowOf('classic', NO_ARROW),
    textAt: { x: -1, y: 0 },
    textLook: { ...line.textLook, size: 11, back: '#ffffff' },
  };
}

/** The page with the lines that its cards ask for, and no others. The same one where they are there already. */
export function withAnswers(page: Page): Page {
  const answers = new Map(answersTo(designIn(page)).map((one) => [one.read.id, one]));
  const family = familyOf(page.things);
  const { byId } = family;
  const boxOf: BoxOf = (id) => {
    const thing = byId.get(id);
    return thing?.kind === 'shape' ? placeOf(family, thing).box : undefined;
  };
  const longest = Math.max(0, ...[...answers.values()].map((one) => answerLabel(one).length));
  /** Its points are counted from the corner of what the cards lie in. */
  const wayIn = (answer: Answer, parent: ThingId): Way | undefined => {
    const way = wayOf(answer, boxOf, longest);
    const { x = 0, y = 0 } = boxOf(parent) ?? {};
    return way && { ...way, via: way.via.map((point) => ({ x: point.x - x, y: point.y - y })) };
  };
  const parentOf = (id: ThingId | undefined): ThingId | undefined => {
    const thing = byId.get(id ?? NO_THING);
    return thing === undefined || thing.kind === 'layer' ? undefined : thing.parent;
  };
  const done = new Set<ThingId>();
  const kept = page.things.flatMap((thing): Thing[] => {
    if (thing.kind !== 'line' || thing.means?.as !== 'dynamoAnswer') return [thing];
    const row = thing.from.thing ?? NO_THING;
    const answer = done.has(row) ? undefined : answers.get(row);
    const way = answer && wayIn(answer, thing.parent ?? NO_THING);
    if (answer === undefined || way === undefined) return [];
    done.add(row);
    return [drawn(isSameWay(thing, way) ? thing : { ...thing, ...way }, answer)];
  });
  const added = [...answers.values()].flatMap((answer) => {
    const parent = parentOf(parentOf(answer.read.id));
    if (done.has(answer.read.id) || parent === undefined) return [];
    const way = wayIn(answer, parent);
    return way === undefined ? [] : [drawn(fresh(way, parent), answer)];
  });
  const things = [...kept, ...added];
  const isSame =
    things.length === page.things.length && things.every((thing, i) => thing === page.things[i]);
  return isSame ? page : { ...page, things };
}
