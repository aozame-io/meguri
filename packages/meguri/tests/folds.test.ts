/** Which parts of the format panel are open: those with something in them, and those that were opened by hand. */
import { afterEach, expect, test } from 'bun:test';

import { flush, setupDom, waitFor } from '../../../tests/dom';
import { all, draw, one } from '../../../tests/stage';
import { readDrawio } from '../../core/src/file/read';
import { BOX, cells, fileOf, PAIR, vertex } from '../../core/tests/samples';
import { DiagramEditor } from '../src/diagramEditor';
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
    'Repeat',
    '3D',
    MORE,
    'Forms of the letters',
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
  expect(titles('details')).toContain('More about the line');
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

test.each(['endSize=12;', 'flowAnimation=1;', 'jumpStyle=arc;', 'sourcePerimeterSpacing=4;'])(
  'a line with %s shows it',
  async (style) => {
    const file = fileOf(cells(PAIR.replace('edgeStyle=', `${style}edgeStyle=`)));
    await open({ defaultDiagram: await readDrawio(file) });
    await press(thing('l'), 230, 70);
    expect(unfolded()).toEqual(['More about the line']);
  },
);

test('with several shapes chosen, what they have in common comes before what is made of them', async () => {
  await start();
  canvas().focus();
  await key('a', { ctrlKey: true });
  expect(unfolded()).toEqual([]);
  expect(titles('details').slice(0, 3)).toEqual([
    'Text and names of all',
    'Make one shape',
    'Arrange by the lines',
  ]);
});

test('with nothing chosen, the page can be arranged at once', async () => {
  await start();
  canvas().focus();
  await key('Escape');
  await key('Escape');
  expect(unfolded()).toEqual(['Arrange by the lines']);
});

test('a new text has nothing open, though it is as large as its letters', async () => {
  await open({});
  await click('Text');
  await key('Escape');
  expect(unfolded()).toEqual([]);
  expect(titles('details')).toContain('Auto layout');
});

test.each([
  ['Rectangle', []],
  // Its size is chosen from a list
  ['Phone screen', ['Position and size', 'Container']],
])('on a phone, where %s is stays closed unless its size is chosen there', async (name, shown) => {
  HTMLElement.prototype.getBoundingClientRect = () => new DOMRect(0, 0, 390, 600);
  draw(DiagramEditor, { label: 'Test', locale: 'en' });
  await waitFor(() => all('nav').length > 0);
  await flush();
  await click('Shapes');
  await click(name);
  await click('Format');
  expect(titles('details')[0]).toBe('Position and size');
  expect(unfolded()).toEqual(shown);
});

test('another list of settings begins at its top as it comes, not after the reader has scrolled it', async () => {
  await start();
  await press(canvas(), 700, 500);
  const panel = one('aside[aria-label="Format"]');
  panel.scrollTop = 30;
  const seen: number[] = [];
  const observer = new MutationObserver(() => {
    observer.disconnect();
    seen.push(panel.scrollTop);
    panel.scrollTop = 50;
  });
  observer.observe(panel, { childList: true, subtree: true });
  await press(thing('a'), 60, 30);
  await flush();
  expect(seen).toEqual([0]);
  expect(panel.scrollTop).toBe(50);
});

test('what says nothing yet is marked, and all show once they are asked for', async () => {
  await start();
  const rest = (): string[] =>
    all('aside[aria-label="Format"] [data-rest] summary').map((el) => el.textContent.trim());
  expect(rest()).toContain('Auto layout');
  const more = one('[data-more]');
  expect(more.getAttribute('aria-expanded')).toBe('false');
  more.click();
  await flush();
  // It is remembered for what is chosen next
  await press(thing('b'), 340, 20);
  expect(one('[data-more]').getAttribute('aria-expanded')).toBe('true');
  // Opened by hand, it is in use
  await turn('Auto layout');
  await press(thing('a'), 60, 30);
  expect(rest()).not.toContain('Auto layout');
});
