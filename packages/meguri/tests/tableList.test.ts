/** The list of the tables of a page, to change them without looking for them in the drawing. */
import { afterEach, expect, test } from 'bun:test';

import { flush, setupDom } from '../../../tests/dom';
import { all, one } from '../../../tests/stage';
import { newDiagram } from '../../core/src/model';
import { diagramFromText } from '../../core/src/written/fromText';
import { clear, click, open, textsOf } from './editorStage';

setupDom();
afterEach(clear);

const LIST = 'aside[aria-label="Format"] section[aria-label="Tables of this page"]';
const SHOP = 'CREATE TABLE users (id bigint PRIMARY KEY); CREATE TABLE orders (id bigint);';
const names = (): string[] => all(`${LIST} li`).map((row) => row.textContent);

test('the tables are listed by their names, and one is opened from there', async () => {
  const { now } = await open({ defaultDiagram: diagramFromText(SHOP) });
  expect(names()).toEqual(['orders', 'users']);
  await click('users');
  expect(all(LIST)).toEqual([]);
  expect(
    one('section[aria-label="Columns of the table"], ul[aria-label="Columns of the table"]')
      .textContent,
  ).toContain('id');
  await flush();
  expect(textsOf(now())).toContain('users');
});
test('a page without tables has no list', async () => {
  await open({ defaultDiagram: newDiagram('One') });
  expect(all(LIST)).toEqual([]);
});
