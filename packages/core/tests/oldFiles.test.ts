/**
 * Files that somebody has saved: old/2026-12-30.megu and .drawio say the same in both forms, with each word that such a file
 * can have, on about 250 things that go through all kinds of looks, lines, stacks, motions and passages.
 *
 * They stay as they are. When this fails, files out there are read differently now: let the reader know the old word too.
 */
import { expect, test } from 'bun:test';
import { join } from 'node:path';

import { readDiagram, writeDiagram } from '../src/file/open';
import type { Diagram } from '../src/model';

const old = (form: string): Promise<string> =>
  Bun.file(join(import.meta.dir, 'old', `2026-12-30.${form}`)).text();
/** What a drawing says, without the elements of draw.io that it was read from, and the one that its layers lie in. */
const saidIn = (diagram: Diagram): unknown => {
  const pages = diagram.pages.map((page) => ({
    ...page,
    things: page.things.flatMap((thing) =>
      thing.kind === 'layer' ? (thing.id === '0' ? [] : { ...thing, parent: undefined }) : thing,
    ),
  }));
  return JSON.parse(
    writeDiagram({ ...diagram, pages, kept: undefined }, 'json'),
    (key, value: unknown) => (key === 'drawio' ? undefined : value),
  );
};

test('a file of each form still says what it said', async () => {
  const [megu, drawio] = await Promise.all(
    [old('megu'), old('drawio')].map(async (text) => readDiagram(await text)),
  );
  if (megu === undefined || drawio === undefined) throw new Error('no drawing');
  expect(megu.pages[0]?.things.length).toBeGreaterThan(200);
  expect(saidIn(drawio)).toEqual(saidIn(megu));
});
test.each(['megu', 'drawio'])('and it is saved as it was: %s', async (form) => {
  const text = await old(form);
  expect(writeDiagram(await readDiagram(text))).toBe(text);
});
