/** Saving a flow from the catalog: what is written, and what is refused. */
import { afterAll, beforeEach, expect, test } from 'bun:test';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { newDiagram, readDiagram, writeDiagram } from '@meguri-dev/core';
import type { ServerChannel } from '@soroe/soroe/core-server';

import { EVENTS, playsFile, playsKey } from '../src/events';
import { heldBy, pageFor, previewFor, saved } from '../src/files';
import { experimental_serverChannel } from '../src/preset';

const FLOW = { epic: 'Shop', nodes: [{ id: 'a', data: { label: 'A' } }], edges: [] };
const BASE = JSON.stringify(FLOW);
const dir = await mkdtemp(join(tmpdir(), 'flows-'));
const file = join(dir, 'order.flow.json');
const key = Bun.hash(file).toString(36);
afterAll(() => rm(dir, { recursive: true, force: true }));
beforeEach(async () => {
  await Bun.write(join(dir, 'package.json'), '{}');
  await Bun.write(file, BASE);
  await pageFor(file);
});

const renamed = async (): Promise<string> =>
  writeDiagram(await readDiagram(BASE.replace('"label":"A"', '"label":"B"')));
const now = (): Promise<string> => Bun.file(file).text();

test('a file gets a page that imports it, with the title from its epic', async () => {
  const { title, importPath } = await pageFor(file);
  expect(title).toBe('Shop/UX Flow');
  expect(await Bun.file(importPath).text()).toContain(JSON.stringify(file));
});
test('only with that option can the page be changed where nothing is saved', async () => {
  const codeOf = async (tryOut?: boolean): Promise<string> => {
    const { importPath } = await pageFor(file, tryOut);
    return Bun.file(importPath).text();
  };
  expect(await codeOf()).toContain(`flowPage(file, "${key}", false)`);
  expect(await codeOf(true)).toContain(`flowPage(file, "${key}", true)`);
});
test('the variant of a file stands behind the title', async () => {
  await Bun.write(file, JSON.stringify({ ...FLOW, variant: 'Guest' }));
  const { title } = await pageFor(file);
  expect(title).toBe('Shop/UX Flow/Guest');
});
test('what was changed on the page is written', async () => {
  const text = await renamed();
  expect(await saved({ key, base: BASE, text })).toBeUndefined();
  expect(await now()).toBe(text);
});
test('nothing is written over what somebody else has written since', async () => {
  const theirs = BASE.replace('Shop', 'Store');
  await Bun.write(file, theirs);
  expect(await saved({ key, base: BASE, text: await renamed() })).toMatchObject({
    problem: 'changed',
    theirs,
  });
  expect(await now()).toBe(theirs);
});
test.each([
  ['a file without a page', { key: 'other' }],
  ['a text that is no drawing', { text: 'rm -rf' }],
  ['a drawing in another form', { text: writeDiagram(newDiagram('Page')) }],
])('%s is refused', async (_, wrong) => {
  expect(await saved({ key, base: BASE, text: await renamed(), ...wrong })).toEqual({
    problem: 'failed',
  });
  expect(await now()).toBe(BASE);
});
test('the server answers only for files that have a page, and says who writes', async () => {
  const listeners = new Map<string, (...args: never[]) => void>();
  const sent: unknown[] = [];
  const add = (event: string, listener: (...args: never[]) => void): void => {
    listeners.set(event, listener);
  };
  const channel: ServerChannel = {
    emit(...said) {
      sent.push(said);
    },
    on: add,
    once: add,
    addListener: add,
    off: () => undefined,
    removeListener: () => undefined,
  };
  await experimental_serverChannel(channel, { author: 'Mika' });
  const ask = listeners.get(EVENTS.ask);
  if (ask === undefined) throw new Error('nobody listens');
  ['other', key].forEach((one) => {
    Reflect.apply(ask, undefined, [{ key: one }]);
  });
  await Bun.sleep(20);
  expect(sent).toEqual([[EVENTS.here, { key, author: 'Mika' }]]);
});

test.each([
  ['./src/Form.stories.tsx', './src/Form.plays.json'],
  ['../ui/Form.story.js', '../ui/Form.plays.json'],
  ['./src/Form.svelte', './src/Form.plays.json'],
])('the diagram of the play functions in %s is saved beside it', (stories, plays) => {
  expect(playsFile(playsKey(stories))?.file).toBe(plays);
});
test('a diagram of play functions is saved for stories that are there, and for nothing else', async () => {
  const stories = join(dir, 'Form.stories.ts');
  const plays = join(dir, 'Form.plays.json');
  await Bun.write(stories, '');
  const own = playsKey(stories);
  expect(await heldBy(own)).toEqual({ content: 'null' });
  const text = await renamed();
  expect(await saved({ key: own, base: 'null', text })).toBeUndefined();
  expect(await Bun.file(plays).text()).toBe(text);
  const content = JSON.stringify(JSON.parse(text));
  expect(await heldBy(own)).toEqual({ content });
  // Somebody else was quicker
  expect(await saved({ key: own, base: 'null', text })).toEqual({
    problem: 'changed',
    theirs: content,
  });
  const none = [playsKey(join(dir, 'Other.stories.ts')), playsKey(join(dir, 'package.json'))];
  expect(await Promise.all(none.map((other) => heldBy(other)))).toEqual([undefined, undefined]);
  expect(await saved({ key: none[1] ?? '', base: '{}', text })).toEqual({ problem: 'failed' });
});
test('the saved diagrams are in the code of the canvas, for a catalog without a server', async () => {
  const module = await previewFor('packages/soroe-addon/sample/src/*.flow.json');
  const code = await Bun.file(module).text();
  expect(code).toContain('./packages/soroe-addon/sample/src/order.flow.json');
});
test('all saved diagrams are found, wherever the stories are, but not those of what is installed', async () => {
  const text = '{}';
  await Promise.all(
    ['A', 'stories/deep/B', 'node_modules/x/C', 'stories/node_modules/D'].map((name) =>
      Bun.write(join(dir, `find/${name}.plays.json`), text),
    ),
  );
  await Bun.write(join(dir, 'find/package.json'), '{}');
  const code = await Bun.file(await previewFor(undefined, join(dir, 'find'))).text();
  expect(code.match(/\.\/[^"]+plays\.json/gu)).toEqual([
    './A.plays.json',
    './stories/deep/B.plays.json',
  ]);
});
test('in another folder than this one, a diagram is beside its stories in that folder', async () => {
  await Bun.write(join(dir, 'shop/Cart.stories.ts'), '');
  const own = playsKey('./Cart.stories.ts');
  const root = join(dir, 'shop');
  expect(await heldBy(own)).toBeUndefined();
  expect(await heldBy(own, root)).toEqual({ content: 'null' });
  expect(await saved({ key: own, base: 'null', text: await renamed() }, root)).toBeUndefined();
  expect(await Bun.file(join(root, 'Cart.plays.json')).exists()).toBe(true);
});
