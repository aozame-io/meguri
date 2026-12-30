/** Out of the list of shapes with a finger, a stylus or a mouse, and the list as it was when it is opened again. */
import { afterEach, beforeAll, expect, test } from 'bun:test';

import { flush, setupDom, waitFor } from '../../../tests/dom';
import { all, draw, one } from '../../../tests/stage';
import { openCatalog } from '../../core/src/catalog/catalog';
import { readDrawio } from '../../core/src/file/read';
import { newDiagram, richOf, type Diagram } from '../../core/src/model';
import { ADDRESS, serveCatalog } from '../../core/tests/catalogSamples';
import { thingId } from '../../core/tests/ids';
import { cells, fileOf, PAIR } from '../../core/tests/samples';
import { drawing, made } from '../../core/tests/stackSamples';
import { DiagramEditor } from '../src/diagramEditor';
import type { DiagramEditorProps } from '../src/diagramEditorProps';
import { LIST as CATALOGS, quietFrames } from './catalogStage';
import { canvas, clear, click, onScreen, open, pointer, thingsOf } from './editorStage';

setupDom();
quietFrames();
let pair: Diagram;
beforeAll(async () => {
  pair = await readDrawio(fileOf(cells(PAIR)));
});
afterEach(clear);

const LIST = 'aside[aria-label="Shapes"], aside[aria-label="Steps"]';
const FINGER = { pointerType: 'touch' };
const LONG = 450;
const START: [number, number] = [5, 5];
/** What a browser sends besides the pointer. `true` when it may go on with it. */
const touch = (name: string): boolean =>
  one(LIST).dispatchEvent(new Event(name, { bubbles: true, cancelable: true }));

const COMPONENT = drawing([
  made(thingId('buy'), [80, 40], {
    parent: thingId('layer'),
    text: richOf('Buy'),
    component: { name: 'Buy' },
  }),
]);
const LISTS: readonly [string, string, Partial<DiagramEditorProps>][] = [
  ['a shape', 'button[aria-label="Ellipse"]', {}],
  ['a component', '[aria-label="Components"] li button', { defaultDiagram: COMPONENT }],
  [
    'a component of a kit',
    '[aria-label="Kits"] li button',
    { kits: [{ id: 'team', name: 'Team', diagram: COMPONENT }] },
  ],
  [
    'one of the own shapes',
    '[aria-label="My shapes"] li button:not([disabled])',
    { defaultOwnShapes: [{ name: 'Mine', drawing: fileOf(cells(PAIR)) }] },
  ],
  [
    'a step of the app',
    '[aria-label="Steps"] li button',
    { workflow: { steps: [{ name: 'request', title: 'Request' }] } },
  ],
];

async function dragsOut(button: string, props: Partial<DiagramEditorProps>): Promise<void> {
  const editor = await open({ defaultDiagram: newDiagram(), ...props });
  const before = thingsOf(editor.now()).length;
  await waitFor(() => all(`aside ${button}`).length > 0);
  pointer('pointerdown', one(`aside ${button}`), START, FINGER);
  await flush(LONG);
  expect(touch('touchmove')).toBe(false);
  pointer('pointermove', document.body, [300, 300], FINGER);
  expect(editor.edits()).toBe(0);
  pointer('pointerup', document.body, [300, 300], FINGER);
  // No click comes after it, which would put a second one there
  expect(touch('touchend')).toBe(false);
  await flush();
  expect(editor.edits()).toBe(1);
  expect(thingsOf(editor.now()).length).toBeGreaterThan(before);
}
test.each(LISTS)('a finger that stays on %s drags it onto the page', (_, button, props) =>
  dragsOut(button, props),
);
test('so does one on a part of a catalog', async () => {
  const { stop } = serveCatalog();
  const catalogs = [await openCatalog(ADDRESS, { name: 'Our parts' })];
  await dragsOut(`${CATALOGS} button[aria-label="Button"]`, { catalogs });
  clear();
  stop();
});

test('a finger that moves at once scrolls the list, and one that only stays puts nothing there', async () => {
  const editor = await open({ defaultDiagram: newDiagram() });
  const ellipse = one('aside button[aria-label="Ellipse"]');
  pointer('pointerdown', ellipse, START, FINGER);
  pointer('pointermove', ellipse, [5, 40], FINGER);
  await flush(LONG);
  expect(touch('touchmove')).toBe(true);
  pointer('pointermove', document.body, [300, 300], FINGER);
  pointer('pointerup', document.body, [300, 300], FINGER);
  expect(touch('touchend')).toBe(true);
  pointer('pointerdown', ellipse, START, FINGER);
  await flush(LONG);
  expect(all('[data-dragging]')).toHaveLength(1);
  pointer('pointerup', ellipse, START, FINGER);
  expect(touch('touchend')).toBe(false);
  await flush();
  expect(all('[data-dragging], [data-lifted]')).toHaveLength(0);
  expect(all('[role="application"] [data-thing]')).toHaveLength(0);
  expect(editor.edits()).toBe(0);
});

test('beside the drawing nothing is put there, nor when the browser takes the finger', async () => {
  const editor = await open({ diagram: pair });
  const ellipse = one('aside button[aria-label="Ellipse"]');
  pointer('pointerdown', ellipse, START);
  pointer('pointermove', document.body, onScreen(230, 200));
  pointer('pointermove', document.body, [2000, 5]);
  pointer('pointerup', document.body, [2000, 5]);
  pointer('pointerdown', ellipse, START, { pointerType: 'pen' });
  await flush(LONG);
  pointer('pointermove', document.body, onScreen(230, 200), { pointerType: 'pen' });
  pointer('pointercancel', document.body, onScreen(230, 200), { pointerType: 'pen' });
  await flush();
  expect(editor.edits()).toBe(0);
  expect(canvas().querySelectorAll('[data-thing]')).toHaveLength(3);
});

test('what is open in the list stays so behind another tab, and is told to the app', async () => {
  const told: (readonly string[])[] = [];
  await open({
    defaultDiagram: newDiagram(),
    defaultOpenShapes: ['uml', 'Team'],
    iconSets: [{ name: 'Team', read: () => Promise.resolve([]) }],
    onOpenShapesChange: (names) => {
      told.push(names);
    },
  });
  const openNow = (): (string | undefined)[] =>
    all('aside details[open] > summary').map((el) => el.textContent);
  expect(openNow()).toEqual(['UML', 'Team']);
  await click('Flowchart');
  await waitFor(() => told.length > 0);
  expect(told.at(-1)).toEqual(['flowchart', 'uml', 'Team']);
  await click('Layers');
  await click('Shapes');
  expect(openNow()).toEqual(['Flowchart', 'UML', 'Team']);
});

test('a kind that few need waits behind the others, and is found open again', async () => {
  const told: (readonly string[])[] = [];
  const onOpenShapesChange = (names: readonly string[]): void => {
    told.push(names);
  };
  const props = { defaultDiagram: newDiagram(), onOpenShapesChange };
  const isOpen = (title: string): boolean | undefined =>
    all('aside details')
      .find((el) => el.querySelector('summary')?.textContent === title)
      ?.hasAttribute('open');
  await open({ ...props, defaultOpenShapes: ['uml'] });
  expect(isOpen('More kinds')).toBe(false);
  expect(isOpen('BPMN')).toBeUndefined();
  await click('BPMN');
  await waitFor(() => told.some((names) => names.includes('bpmn')));
  clear();
  await open({ ...props, defaultOpenShapes: ['bpmn'] });
  expect([isOpen('More kinds'), isOpen('BPMN'), isOpen('UML')]).toEqual([true, true, false]);
});

test('on a phone the list closes with what is let go, and opens again as it was left', async () => {
  HTMLElement.prototype.getBoundingClientRect = () => new DOMRect(0, 0, 390, 600);
  draw(DiagramEditor, { label: 'Test', locale: 'en', defaultDiagram: pair });
  await waitFor(() => canvas().querySelectorAll('[data-thing]').length === 3);
  const list = one(LIST);
  expect(list.hidden).toBe(true);
  await click('Shapes');
  await click('General');
  await click('Flowchart');
  list.scrollTop = 120;
  list.dispatchEvent(new Event('scroll'));
  const sign = one('aside details[open] button[title]');
  pointer('pointerdown', sign, START, FINGER);
  await flush(LONG);
  pointer('pointermove', document.body, [200, 500], FINGER);
  pointer('pointerup', document.body, [200, 500], FINGER);
  await flush();
  expect(canvas().querySelectorAll('.meguri-paper [data-thing]')).toHaveLength(4);
  expect(list.hidden).toBe(true);
  list.scrollTop = 0;
  await click('Shapes');
  expect(one(LIST)).toBe(list);
  expect(list.hidden).toBe(false);
  expect(all('aside details[open] > summary').map((el) => el.textContent)).toEqual(['Flowchart']);
  await waitFor(() => list.scrollTop === 120);
});
