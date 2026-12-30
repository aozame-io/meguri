/** The diagram is made anew from the stories, and what somebody did in it stays. */
import { expect, test } from 'bun:test';

import {
  readDiagram,
  writeDiagram,
  type Diagram,
  type Page,
  type Shape,
  type Thing,
} from '@meguri-dev/core';
import { plain, richOf } from '@meguri-dev/core/internal';

import { CommentId, type ThingId, sure } from '../../core/src/brands';
import { thingId } from '../../core/tests/ids';
import { entriesIn, entryIn, isEntry, textIn, type Entry } from '../src/json';
import { merged } from '../src/merge';
import { playedOf, type Play, type Played } from '../src/plays';

const about = { title: 'Interaction flow', size: { width: 390, height: 300 }, out: 'Not there' };

/** `[what was done, what the page looks like then]` after the first look. */
type Step = readonly [string, string];
const story = (name: string, first: string, ...steps: readonly Step[]): Play => ({
  id: name.toLowerCase(),
  name,
  stops: [['', first] as const, ...steps].map(([done, page], until) => ({
    until,
    label: until === 0 ? '' : 'userEvent.click(<button>)',
    look: { page, fields: '' },
    words: until === 0 ? [] : [done],
  })),
});
const played = (...plays: Play[]): Played => {
  const found = playedOf(plays, { start: 'Start', screen: (n) => `Screen ${String(n)}` });
  if (found === undefined) throw new Error('nothing was played');
  return found;
};
const SHOP = [
  story('Bought', 'shop', ['Buy', 'cart'], ['Pay', 'thanks']),
  story('Empty', 'shop', ['Clear', 'nothing']),
];

const again = async (text: string, plays: Play[], size = about.size): Promise<Diagram> => {
  const file: unknown = JSON.parse(text);
  if (!isEntry(file)) throw new Error('no file');
  const { pages } = await readDiagram(text);
  const places = new Map(
    pages[0]?.things.flatMap((thing) => (thing.kind === 'shape' ? [[thing.id, thing.box]] : [])),
  );
  const next = merged(played(...plays), { ...about, size }, { file, places });
  return readDiagram(JSON.stringify(next));
};
const begun = (...plays: Play[]): Promise<Diagram> =>
  readDiagram(JSON.stringify(merged(played(...plays), about)));

const thingsOf = ({ pages }: Diagram): readonly Thing[] => pages[0]?.things ?? [];
const shapesOf = (diagram: Diagram): Shape[] =>
  thingsOf(diagram).filter((thing) => thing.kind === 'shape');
const named = (diagram: Diagram, name: string): Shape => {
  const shape = shapesOf(diagram).find(({ text }) => plain(text) === name);
  if (shape === undefined) throw new Error(`no ${name}`);
  return shape;
};
const names = (diagram: Diagram): string[] => shapesOf(diagram).map(({ text }) => plain(text));
const lines = (diagram: Diagram): string[] => {
  const name = new Map(shapesOf(diagram).map(({ id, text }) => [id, plain(text)]));
  return thingsOf(diagram).flatMap((thing) =>
    thing.kind === 'line'
      ? [
          [
            name.get(thingId(thing.from.thing ?? '')),
            plain(thing.text),
            name.get(thingId(thing.to.thing ?? '')),
          ].join(' > '),
        ]
      : [],
  );
};
const edited = (diagram: Diagram, edit: (page: Page) => Page): Diagram => ({
  ...diagram,
  pages: diagram.pages.map((page) => edit(page)),
});
const withThings = (diagram: Diagram, edit: (thing: Thing) => Thing | undefined): Diagram =>
  edited(diagram, (page) => ({ ...page, things: page.things.flatMap((one) => edit(one) ?? []) }));
const moved = (diagram: Diagram, name: string, x: number, y: number): Diagram => {
  const { id } = named(diagram, name);
  return withThings(diagram, (thing) =>
    thing.id === id && thing.kind === 'shape' ? { ...thing, box: { ...thing.box, x, y } } : thing,
  );
};
const without = (diagram: Diagram, id: string): Diagram =>
  withThings(diagram, (thing) =>
    thing.id === id ||
    (thing.kind === 'line' && [thing.from.thing, thing.to.thing].includes(thingId(id)))
      ? undefined
      : thing,
  );
const commented = (diagram: Diagram, on: ThingId | undefined): Diagram =>
  edited(diagram, (page) => ({
    ...page,
    comments: [
      {
        id: sure(CommentId, 'c'),
        by: 'Mika',
        at: '2026-12-26T09:00:00.000Z',
        text: 'Why?',
        on,
        place: { x: 0, y: 0 },
        replies: [],
      },
    ],
  }));
const fileOf = (diagram: Diagram): Entry => {
  const file: unknown = JSON.parse(writeDiagram(diagram));
  return isEntry(file) ? file : {};
};

test('the stories become screens that show them after so many steps', async () => {
  const diagram = await begun(...SHOP);
  expect(names(diagram)).toEqual(['Start', 'Screen 2', 'Bought', 'Empty']);
  expect(lines(diagram)).toEqual([
    'Start > Buy > Screen 2',
    'Screen 2 > Pay > Bought',
    'Start > Clear > Empty',
  ]);
  expect(named(diagram, 'Screen 2').data).toEqual([
    { name: 'screen', value: 'bought#1' },
    { name: 'scenarios', value: 'bought' },
  ]);
});
test('with the same stories nothing changes, also when it was saved', async () => {
  const first = writeDiagram(await begun(...SHOP));
  expect(writeDiagram(await again(first, SHOP))).toBe(first);
  const worked = writeDiagram(
    commented(moved(await begun(...SHOP), 'Bought', 2000, 900), undefined),
  );
  expect(writeDiagram(await again(worked, SHOP))).toBe(worked);
});
test('places, names and comments stay when a step comes in between and a story comes along', async () => {
  const start = moved(await begun(...SHOP), 'Bought', 2000, 900);
  const { id } = named(start, 'Screen 2');
  const work = commented(
    withThings(start, (thing) =>
      thing.id === id ? { ...thing, text: richOf('The cart') } : thing,
    ),
    named(start, 'Bought').id,
  );
  const next = await again(writeDiagram(work), [
    story('Bought', 'shop', ['Buy', 'cart'], ['Next', 'address'], ['Pay', 'thanks']),
    story('Empty', 'shop', ['Clear', 'nothing']),
    story('Asked', 'shop', ['Ask', 'question']),
  ]);
  expect(names(next).toSorted()).toEqual([
    'Asked',
    'Bought',
    'Empty',
    'Screen 3',
    'Start',
    'The cart',
  ]);
  expect(lines(next)).toContain('Screen 3 > Pay > Bought');
  expect(named(next, 'Bought').box).toMatchObject({ x: 2000, y: 900 });
  expect(named(next, 'Bought').id).toBe(named(start, 'Bought').id);
  expect(named(next, 'The cart').box).toEqual(named(start, 'Screen 2').box);
  expect(next.pages[0]?.comments?.[0]?.on).toBe(named(next, 'Bought').id);
  // The new ones stand on none of the others
  const boxes = shapesOf(next).map(({ box }) => box);
  const apart = boxes.every((a, i) =>
    boxes.every(
      (b, j) =>
        i === j ||
        a.x + a.width <= b.x ||
        b.x + b.width <= a.x ||
        a.y + a.height <= b.y ||
        b.y + b.height <= a.y,
    ),
  );
  expect(apart).toBe(true);
});
test('a screen is found again when its look and the words on the button have changed', async () => {
  const start = moved(await begun(...SHOP), 'Bought', 2000, 900);
  const next = await again(writeDiagram(start), [
    story('Bought', 'new shop', ['Add', 'new cart'], ['Order', 'new thanks']),
    story('Empty', 'new shop', ['Clear', 'nothing']),
  ]);
  expect(shapesOf(next).map(({ id }) => id)).toEqual(shapesOf(start).map(({ id }) => id));
  expect(lines(next)).toContain('Screen 2 > Order > Bought');
  expect(named(next, 'Bought').box).toMatchObject({ x: 2000, y: 900 });
});
test('what somebody deleted does not come back', async () => {
  const start = await begun(...SHOP);
  const next = await again(writeDiagram(without(start, named(start, 'Empty').id)), SHOP);
  expect(names(next)).toEqual(['Start', 'Screen 2', 'Bought']);
  expect(names(await again(writeDiagram(next), SHOP))).toEqual(names(next));
  const line = thingsOf(start).find(({ text }) => plain(text) === 'Pay');
  expect(lines(await again(writeDiagram(without(start, line?.id ?? '')), SHOP))).toHaveLength(2);
});
test('a screen that is no longer shown goes, and comes back to its place', async () => {
  const start = moved(await begun(...SHOP), 'Bought', 2000, 900);
  const failing = [story('Bought', 'shop', ['Buy', 'cart']), SHOP[1] ?? story('', '')];
  const less = await again(writeDiagram(start), failing);
  expect(names(less)).not.toContain('Screen 3');
  expect(shapesOf(less)).toHaveLength(3);
  const back = await again(writeDiagram(less), SHOP);
  expect(shapesOf(back)).toHaveLength(4);
  expect(shapesOf(back).map(({ box: { x, y } }) => [x, y])).toContainEqual([2000, 900]);
});
test('a screen that is no longer shown stays while a comment hangs on it, without its story', async () => {
  const start = await begun(...SHOP);
  const { id } = named(start, 'Empty');
  const [only] = SHOP;
  if (only === undefined) throw new Error('no story');
  const less = await again(writeDiagram(commented(start, id)), [only]);
  expect(named(less, 'Empty').data).toEqual([{ name: 'noStoryReason', value: 'Not there' }]);
  const back = await again(writeDiagram(less), SHOP);
  expect(named(back, 'Empty')).toMatchObject({
    id,
    data: [
      { name: 'screen', value: 'empty#1' },
      { name: 'scenarios', value: 'empty' },
    ],
  });
});
test('shapes and lines that somebody added stay', async () => {
  const start = await begun(...SHOP);
  const [from, to] = [named(start, 'Empty'), named(start, 'Start')];
  const work = edited(start, (page) => {
    const line = page.things.find(({ kind }) => kind === 'line');
    if (line?.kind !== 'line') throw new Error('no line');
    const back = {
      ...line,
      id: thingId('back'),
      text: richOf('Back'),
      from: { ...line.from, thing: from.id },
      to: { ...line.to, thing: to.id },
      data: undefined,
    };
    const note = {
      ...from,
      id: thingId('note'),
      shape: 'ellipse',
      text: richOf('Later'),
      data: undefined,
      box: { x: 0, y: 3000, width: 100, height: 100 },
    };
    return { ...page, things: [...page.things, note, back] };
  });
  const next = await again(writeDiagram(work), SHOP);
  expect(lines(next)).toContain('Empty > Back > Start');
  expect(named(next, 'Later').box.y).toBe(3000);
  // The screens stay beside what was drawn with them
  expect(named(next, 'Empty').box).toEqual(from.box);
});
test('the screens are as high as the stories need now, but for those that somebody has sized', async () => {
  const start = moved(await begun(...SHOP), 'Bought', 2000, 900);
  const { id } = named(start, 'Empty');
  const work = withThings(start, (thing) =>
    thing.id === id && thing.kind === 'shape'
      ? { ...thing, box: { ...thing.box, width: 800, height: 600 } }
      : thing,
  );
  const next = await again(writeDiagram(work), SHOP, { width: 390, height: 500 });
  expect(named(next, 'Bought').box).toEqual({ x: 2000, y: 900, width: 390, height: 500 });
  expect(named(next, 'Empty').box).toMatchObject({ width: 800, height: 600 });
});
test('scenarios follow the stories, and those of somebody stay', async () => {
  const file = fileOf(await begun(...SHOP));
  const mine = {
    ...file,
    scenarios: [...entriesIn(file, 'scenarios'), { id: 'mine', label: 'Mine' }],
    // oxlint-disable-next-line oxc/no-map-spread -- the file stays as it is
    nodes: entriesIn(file, 'nodes').map((node) => ({
      ...node,
      data: { ...entryIn(node, 'data'), scenarios: ['bought', 'mine'] },
    })),
  };
  const next = fileOf(
    await again(JSON.stringify(mine), [
      story('Bought', 'shop', ['Buy', 'cart']),
      story('Asked', 'shop', ['Ask', 'question']),
    ]),
  );
  expect(entriesIn(next, 'scenarios').map((one) => textIn(one, 'id'))).toEqual([
    'bought',
    'asked',
    'mine',
  ]);
  expect(entryIn(entriesIn(next, 'nodes')[0] ?? {}, 'data')['scenarios']).toEqual([
    'bought',
    'asked',
    'mine',
  ]);
});
