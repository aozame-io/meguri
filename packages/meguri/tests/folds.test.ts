/** Which parts of the format panel are open: those with something in them, and those that were opened by hand. */
import { afterEach, expect, test } from 'bun:test';

import { flush, setupDom } from '../../../tests/dom';
import { all, one } from '../../../tests/stage';
import { readDrawio } from '../../core/src/file/read';
import { BOX, cells, fileOf, PAIR, vertex } from '../../core/tests/samples';
import { canvas, clear, click, key, open, press, thing } from './editorStage';

setupDom();
afterEach(clear);

const SECOND = 'x="300" y="0" width="80" height="40"';
const start = async (style = '', around = (cell: string): string => cell): Promise<void> => {
  const first = around(vertex('a', 'One', `html=1;${style}`, BOX));
  const file = fileOf(cells(first + vertex('b', 'Two', 'html=1;', SECOND)));
  await open({ defaultDiagram: await readDrawio(file) });
  await press(thing('a'), 60, 30);
};
const titles = (which: string): string[] =>
  all(`aside[aria-label="Format"] ${which}:not(.najimu-menu, [class*="popover"]) > summary`).map(
    (el) => el.textContent.trim(),
  );
const unfolded = (): string[] => titles('details[open]');
const turn = async (title: string): Promise<void> => {
  const summary = all('aside[aria-label="Format"] summary').find(
    (el) => el.textContent.trim() === title,
  );
  if (summary === undefined) throw new Error(`no part ${title}`);
  summary.click();
  await flush();
};
const MORE = 'More about the text';

test('what few need is closed for a usual shape, and what most need is no part that closes', async () => {
  await start();
  expect(unfolded()).toEqual([]);
  expect(titles('details')).toEqual([
    'Auto layout',
    MORE,
    'Line and corners',
    'Details of the form',
    'Points of the shape',
    'Container',
    'Motion',
    'Tags',
    'Link and data',
  ]);
  const text = one('section[aria-label="Text"]');
  const outside = [...text.querySelectorAll('label')].filter(
    (el) => el.closest('details') === null,
  );
  expect(outside.map((el) => el.textContent.trim()).join(' ')).toContain('Text size');
});

test.each([
  ['spacing=2;meguriLetterSpacing=3;', MORE],
  ['labelBackgroundColor=#ffcc00;', MORE],
  ['horizontal=0;', MORE],
  ['container=1;', 'Container'],
])('a shape with %s opens %s', async (style, title) => {
  await start(style);
  expect(unfolded()).toEqual([title]);
});

test.each([
  ['link="https://example.com"', 'Link and data'],
  ['tooltip="More"', 'Link and data'],
  ['owner="Me"', 'Link and data'],
  ['tags="new"', 'Tags'],
])('a shape with %s opens %s', async (attribute, title) => {
  await start('', (cell) =>
    cell
      .replace('<mxCell id="a" value="One"', `<object label="One" ${attribute} id="a"><mxCell`)
      .replace('</mxCell>', '</mxCell></object>'),
  );
  expect(unfolded()).toEqual([title]);
});

test('a name alone does not open its part', async () => {
  const read = await readDrawio(fileOf(cells(vertex('a', 'One', 'html=1;', BOX))));
  const pages = read.pages.map((page) => ({
    ...page,
    things: page.things.map((shape) => ({ ...shape, name: 'Home' })),
  }));
  await open({ defaultDiagram: { ...read, pages } });
  await press(thing('a'), 60, 30);
  expect(one('section[aria-label="Link and data"]').querySelector('input')?.value).toBe('Home');
  expect(unfolded()).toEqual([]);
});

test('nor does what is behind the text of a line, which every line has', async () => {
  await open({ defaultDiagram: await readDrawio(fileOf(cells(PAIR))) });
  await press(thing('l'), 230, 70);
  expect(unfolded()).toEqual([]);
});

test('what was opened by hand is open for the next shape too, until it is closed', async () => {
  await start();
  await turn('Tags');
  expect(unfolded()).toEqual(['Tags']);
  await press(thing('b'), 340, 20);
  expect(unfolded()).toEqual(['Tags']);
  await turn('Tags');
  await press(thing('a'), 60, 30);
  expect(unfolded()).toEqual([]);
});

test('a part stays open while its last value is taken away', async () => {
  await start('labelBackgroundColor=#ffcc00;');
  const box = all('section[aria-label="Text"] label').find((el) =>
    el.textContent.trim().startsWith('Behind the text'),
  );
  box?.click();
  await flush();
  expect(unfolded()).toEqual([MORE]);
  canvas().focus();
  await key('Escape');
  await press(thing('a'), 60, 30);
  expect(unfolded()).toEqual([]);
});

test('the points of a form are open while they are worked on', async () => {
  await start();
  await click('Edit points');
  expect(unfolded()).toEqual(['Points of the shape']);
  // The button that ends it is still there
  await click('Edit points');
  expect(unfolded()).toEqual(['Points of the shape']);
});
