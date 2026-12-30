/** The labels that count things, and two shapes that change places. */
import { expect, test } from 'bun:test';

import { sceneOf } from '../src/draw/scene';
import { guessed } from '../src/draw/text';
import { patched } from '../src/editor/edits';
import { readDrawio } from '../src/file/read';
import { writeDrawio } from '../src/file/write';
import type { Page } from '../src/model';
import { thingId } from './ids';

const cell = (id: string, style: string, x: number): string =>
  `<mxCell id="${id}" value="" style="${style}" vertex="1" parent="1"><mxGeometry x="${String(x)}" width="80" height="40" as="geometry"/></mxCell>`;
const file = `<mxfile><diagram id="p" name="P"><mxGraphModel><root><mxCell id="0"/><mxCell id="1" parent="0"/>${cell('a', 'enumerate=1;', 0)}${cell('b', '', 100)}${cell('c', 'enumerate=1;enumerateValue=7b;', 200)}${cell('d', 'enumerate=1;', 300)}</root></mxGraphModel></diagram></mxfile>`;
const numbers = (page: Page): (string | undefined)[] =>
  ['a', 'b', 'c', 'd'].map(
    (id) => sceneOf(page, { measure: guessed, live: false }).placed.get(thingId(id))?.said?.number,
  );

test('things are counted from the back to the front, and one with its own number is left out', async () => {
  const { pages } = await readDrawio(file);
  const [page] = pages;
  if (page === undefined) throw new Error('no page');
  expect(numbers(page)).toEqual(['1', undefined, '7b', '2']);
  const front = {
    ...page,
    things: page.things.toSorted((a, b) => (a.id === 'a' ? 1 : b.id === 'a' ? -1 : 0)),
  };
  expect(numbers(front)).toEqual(['2', undefined, '7b', '1']);
});

test('a number that is put on or taken away counts the others anew', async () => {
  const diagram = await readDrawio(file);
  const [page] = diagram.pages;
  if (page === undefined) throw new Error('no page');
  const options = { measure: guessed, live: false };
  const before = sceneOf(page, options);
  const now = patched(page, ['a'], (thing) => ({ ...thing, number: undefined }));
  expect(sceneOf(now, options, before).placed.get(thingId('d'))?.said?.number).toBe('1');
  const written = writeDrawio({ ...diagram, pages: [now] });
  expect(written).toContain('enumerateValue=7b');
  expect(written.match(/enumerate=1/gu)).toHaveLength(2);
});
