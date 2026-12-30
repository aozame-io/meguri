/** Two who change the same drawing at once: nothing that only one of them did is lost. */
import { expect, test } from 'bun:test';

import { mergedWith, readDiagram, type Diagram } from '../src/index';
import { thingId, thingIds } from './ids';

type Written = Readonly<Record<string, unknown>>;
const BOX = [0, 0, 100, 40];
const first: readonly Written[] = [
  { id: 'group', shape: 'swimlane', box: [0, 100, 300, 200] },
  { id: 'a', box: BOX, text: 'A' },
  { id: 'b', box: [200, 0, 100, 40], text: 'B' },
  { id: 'a-b', from: 'a', to: 'b' },
];
const drawing = (things: readonly Written[], more: Written = {}): Promise<Diagram> =>
  readDiagram(
    JSON.stringify({
      type: 'meguri',
      version: 1,
      pages: [{ id: 'p', name: 'P', things: [{ kind: 'layer', id: 'layer' }, ...things], ...more }],
    }),
  );
const changed = (id: string, change: Written): readonly Written[] =>
  first.map((one) => (one['id'] === id ? { ...one, ...change } : one));
const without = (...ids: readonly string[]): readonly Written[] =>
  first.filter(({ id }) => !ids.includes(String(id)));
async function merged(mine: readonly Written[], theirs: readonly Written[]) {
  const [base, a, b] = await Promise.all([first, mine, theirs].map((one) => drawing(one)));
  if (base === undefined || a === undefined || b === undefined) throw new Error('not read');
  const { diagram, both } = mergedWith(base, a, b);
  const things = new Map(diagram.pages[0]?.things.map((one) => [one.id, one]));
  return { things, both, base: b };
}

test('what only the other one changed comes in, also beside a change of mine in the same shape', async () => {
  const { things, both } = await merged(
    changed('a', { box: [40, 0, 100, 40] }),
    changed('a', { text: 'Queue', look: { fill: '#dae8fc' } }),
  );
  const a = things.get(thingId('a'));
  expect(a?.kind === 'shape' && a.box.x).toBe(40);
  expect(a?.text[0]?.text).toBe('Queue');
  expect(a?.kind === 'shape' && a.look.fill).toBe('#dae8fc');
  expect(both).toEqual([]);
});

test('what both added is there, each in its place in the order', async () => {
  const [one, two, ...rest] = first;
  const { things, both } = await merged(
    [...first, { id: 'mine', box: BOX }],
    [one, two, { id: 'theirs', box: BOX }, ...rest].filter((it) => it !== undefined),
  );
  expect([...things.keys()]).toEqual(thingIds('layer', 'group', 'a', 'theirs', 'b', 'a-b', 'mine'));
  expect(both).toEqual([]);
});

test('the same text changed in two ways stays as mine, and is told', async () => {
  const { things, both } = await merged(changed('a', { text: 'X' }), changed('a', { text: 'Y' }));
  expect(things.get(thingId('a'))?.text[0]?.text).toBe('X');
  expect(both).toEqual(['a']);
});

test('what one took away is gone, unless the other one changed it', async () => {
  const gone = await merged(changed('a', { text: 'X' }), without('b', 'a-b'));
  expect([...gone.things.keys()]).toEqual(thingIds('layer', 'group', 'a'));
  const kept = await merged(changed('b', { text: 'X' }), without('b', 'a-b'));
  expect([...kept.things.keys()]).toEqual(thingIds('layer', 'group', 'a', 'b'));
  expect(kept.both).toEqual(['b']);
});

test('a frame that somebody has put something into is not gone', async () => {
  const { things } = await merged(
    [...first, { id: 'in', parent: 'group', box: BOX }],
    without('group'),
  );
  expect(things.has(thingId('group'))).toBe(true);
  expect(things.has(thingId('in'))).toBe(true);
});

test('without a change of mine it is what they have', async () => {
  const { base, things } = await merged(first, without('a', 'a-b'));
  expect([...things.values()]).toEqual([...(base.pages[0]?.things ?? [])]);
});
