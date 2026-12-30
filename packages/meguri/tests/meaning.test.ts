/** Boxes and lines that become tables and relations by the panel, and free ones again. */
import { afterEach, expect, test } from 'bun:test';

import { flush, setupDom } from '../../../tests/dom';
import { all, one } from '../../../tests/stage';
import { readDrawio } from '../../core/src/file/read';
import { databaseOf } from '../../core/src/index';
import { cells, fileOf, PAIR } from '../../core/tests/samples';
import { clear, click, open, press, thing } from './editorStage';

setupDom();
afterEach(clear);

const PANEL = 'aside[aria-label="Format"]';
const deeds = (): string[] =>
  all(`${PANEL} section[aria-label="Meaning"] button`).map((button) => button.textContent);

test('a line between two boxes becomes a relation of tables, turns, and is free again', async () => {
  const { now } = await open({ defaultDiagram: await readDrawio(fileOf(cells(PAIR))) });
  await press(thing('a'), 100, 70);
  expect(deeds()).toEqual(['Make a database table']);
  await press(thing('l'), 200, 70);
  expect(deeds()).toEqual(['Make a relation of tables']);
  await click('Make a relation of tables');
  const refers = () => {
    const { tables, references } = databaseOf(now());
    const nameOf = (id: string) => tables.find((table) => table.id === id)?.name;
    return references.map(({ from, to }) => [nameOf(from), nameOf(to)]);
  };
  expect(refers()).toEqual([['Two', 'One']]);
  // What it means can be chosen here as well as where only tables are drawn
  expect(one(`${PANEL} section[aria-label="Relation"]`).textContent).toContain('One to many');
  expect(deeds()).toEqual(['Refer the other way', 'Back to a free drawing']);
  await click('Refer the other way');
  expect(refers()).toEqual([['One', 'Two']]);
  await click('Back to a free drawing');
  await flush();
  expect(refers()).toEqual([]);
  expect(deeds()).toEqual(['Make a relation of tables']);
});
