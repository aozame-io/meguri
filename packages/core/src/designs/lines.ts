/** The lines of a design: from each row that says what is read to the key or the index that finds it, and from a row to what it names. */
import { NO_THING, type ThingId } from '../brands';
import type { Box } from '../canvas/geometry';
import { newLine } from '../file/fresh';
import { arrowOf } from '../looks';
import { endAt, NO_ARROW, plain, richOf, type Line, type Page, type Thing } from '../model';
import { familyOf, placeOf } from '../shapes/place';
import { cardsIn } from './cards';
import type { Speech, Way } from './speech';

const LOOKS = {
  good: { stroke: '#1f5fbf', dash: [] },
  costly: { stroke: '#b45f06', dash: [3, 3] },
  /** Nothing but reading the whole table answers it. */
  lost: { stroke: '#c0303d', dash: [3, 3] },
  link: { stroke: '#7a8494', dash: [] },
} as const;

/** How wide a letter of a label is, about, and what is free beside it. */
const LETTER = 6;
const BESIDE = 24;
type Course = Pick<Line, 'from' | 'to' | 'via' | 'textBy'>;
type BoxOf = (id: ThingId) => Box | undefined;
/**
 * From the side of the row to the row of the key or the index, or to the title of the table when all of it is read. The
 * line first goes straight out of its row, as far as the longest of the labels: there no other line can lie on it.
 */
function courseOf(way: Way, boxOf: BoxOf, longest: number): Course | undefined {
  const target = way.target ?? way.card;
  const [row, card] = [boxOf(way.id), way.card && boxOf(way.card)];
  if (row === undefined || card === undefined || target === undefined) return undefined;
  const isLeft = row.x + row.width / 2 <= card.x + card.width / 2;
  const [from, to, sign] = isLeft ? [1, 0, 1] : [0, 1, -1];
  const gap = isLeft ? card.x - row.x - row.width : row.x - card.x - card.width;
  const out = Math.round(Math.max(0, Math.min(longest * LETTER + BESIDE, gap * 0.8)));
  return {
    from: endAt(way.id, { x: from, y: 0.5 }),
    to: endAt(target, { x: to, y: way.target === undefined ? 0.05 : 0.5 }),
    via: [{ x: row.x + from * row.width + sign * out, y: row.y + row.height / 2 }],
    textBy: { x: (sign * out) / 2, y: 0 },
  };
}
const STUB = 26;
const APART = 12;
/** Around the right side of the cards, each a little further out than the one before. */
function linkOf(from: ThingId, to: ThingId, at: number, boxOf: BoxOf): Course | undefined {
  const [row, card] = [boxOf(from), boxOf(to)];
  if (row === undefined || card === undefined) return undefined;
  const x = Math.max(row.x + row.width, card.x + card.width) + STUB + at * APART;
  // Those that come into the title from above and from below do not lie on each other
  const y = row.y < card.y ? 8 : 18;
  return {
    from: endAt(from, { x: 1, y: 0.5 }),
    to: endAt(to, { x: 1, y: y / card.height }),
    via: [
      { x, y: row.y + row.height / 2 },
      { x, y: card.y + y },
    ],
    textBy: { x: 0, y: 0 },
  };
}
const isSameCourse = (line: Line, course: Course): boolean =>
  JSON.stringify([line.from, line.to, line.via, line.textBy]) ===
  JSON.stringify([course.from, course.to, course.via, course.textBy]);

/** A line that a card asks for. */
type Asked = {
  readonly row: ThingId;
  readonly as: NonNullable<Line['means']>['as'];
  readonly course: Course;
  readonly label: string;
  readonly look: (typeof LOOKS)[keyof typeof LOOKS];
};
function drawn(line: Line, { label, look }: Asked): Line {
  // What somebody made of it by hand stays, until it says something else
  return plain(line.text) === label
    ? line
    : { ...line, text: richOf(label), look: { ...line.look, ...look } };
}
function fresh(asked: Asked, parent: ThingId): Line {
  const { as, course, look } = asked;
  // Straight: lines that go around would share their ways, and nobody could tell which of them leads where
  const line = newLine(parent, course.from, course.to, 'straight');
  return {
    ...line,
    ...course,
    look: { ...line.look, ...look },
    means: { as },
    end: arrowOf(asked.label === '' ? 'open' : 'classic', NO_ARROW),
    textAt: { x: -1, y: 0 },
    textLook: { ...line.textLook, size: 11, back: '#ffffff' },
  };
}

/** The page with the lines that the cards of a design ask for, and no others. The same one where they are there already. */
export function withLines(page: Page, speech: Speech): Page {
  const cards = cardsIn(page, speech);
  const ways = speech.ways(cards).filter(({ card }) => card !== undefined);
  const family = familyOf(page.things);
  const { byId } = family;
  const boxOf: BoxOf = (id) => {
    const thing = byId.get(id);
    return thing?.kind === 'shape' ? placeOf(family, thing).box : undefined;
  };
  const longest = Math.max(0, ...ways.map(({ label }) => label.length));
  const links = speech.link === undefined ? [] : (speech.links?.(cards) ?? []);
  const { answer, link = answer } = speech;
  const asked = new Map(
    [
      ...ways.map((way): [ThingId, Omit<Asked, 'course'>, Course | undefined] => [
        way.id,
        { row: way.id, as: answer, label: way.label, look: LOOKS[way.look] },
        courseOf(way, boxOf, longest),
      ]),
      ...links.map(({ from, to }, i): [ThingId, Omit<Asked, 'course'>, Course | undefined] => [
        from,
        { row: from, as: link, label: '', look: LOOKS.link },
        linkOf(from, to, i, boxOf),
      ]),
    ].flatMap(([id, one, course]): [ThingId, Asked][] =>
      course === undefined ? [] : [[id, { ...one, course }]],
    ),
  );
  /** Its points are counted from the corner of what the cards lie in. */
  const inside = (course: Course, parent: ThingId): Course => {
    const { x = 0, y = 0 } = boxOf(parent) ?? {};
    return { ...course, via: course.via.map((point) => ({ x: point.x - x, y: point.y - y })) };
  };
  const parentOf = (id: ThingId | undefined): ThingId | undefined => {
    const thing = byId.get(id ?? NO_THING);
    return thing === undefined || thing.kind === 'layer' ? undefined : thing.parent;
  };
  const done = new Set<ThingId>();
  const kept = page.things.flatMap((thing): Thing[] => {
    const as = thing.means?.as;
    if (thing.kind !== 'line' || (as !== answer && as !== link)) return [thing];
    const row = thing.from.thing ?? NO_THING;
    const one = done.has(row) ? undefined : asked.get(row);
    if (one?.as !== as) return [];
    done.add(row);
    const course = inside(one.course, thing.parent ?? NO_THING);
    return [drawn(isSameCourse(thing, course) ? thing : { ...thing, ...course }, one)];
  });
  const added = [...asked.values()].flatMap((one) => {
    const parent = parentOf(parentOf(one.row));
    if (done.has(one.row) || parent === undefined) return [];
    return [drawn(fresh({ ...one, course: inside(one.course, parent) }, parent), one)];
  });
  const things = [...kept, ...added];
  const isSame =
    things.length === page.things.length && things.every((thing, i) => thing === page.things[i]);
  return isSame ? page : { ...page, things };
}
