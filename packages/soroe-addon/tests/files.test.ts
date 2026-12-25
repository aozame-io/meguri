/** Saving a flow from the catalog: what is written, and what is refused. */
import { afterAll, beforeEach, expect, test } from 'bun:test';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { newDiagram, readDiagram, writeDiagram } from '@meguri-dev/core';
import type { ServerChannel } from '@soroe/soroe/core-server';

import { EVENTS } from '../src/events';
import { pageFor, saved } from '../src/files';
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
test('what was changed on the page is written', async () => {
  const text = await renamed();
  expect(await saved({ key, base: BASE, text })).toBeUndefined();
  expect(await now()).toBe(text);
});
test('nothing is written over what somebody else has written since', async () => {
  const theirs = BASE.replace('Shop', 'Store');
  await Bun.write(file, theirs);
  expect(await saved({ key, base: BASE, text: await renamed() })).toBe('changed');
  expect(await now()).toBe(theirs);
});
test.each([
  ['a file without a page', { key: 'other' }],
  ['a text that is no drawing', { text: 'rm -rf' }],
  ['a drawing in another form', { text: writeDiagram(newDiagram('Page')) }],
])('%s is refused', async (_, wrong) => {
  expect(await saved({ key, base: BASE, text: await renamed(), ...wrong })).toBe('failed');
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
  expect(sent).toEqual([[EVENTS.here, { key, author: 'Mika' }]]);
});
