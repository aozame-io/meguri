/** The panel of a chart, and the window with its numbers. */
import { afterEach, beforeAll, expect, test } from 'bun:test';

import { flush, setupDom } from '../../../tests/dom';
import { all, one } from '../../../tests/stage';
import { SAMPLE_CHART, type Chart } from '../../core/src/chart';
import { freshShape } from '../../core/src/editor/newShapes';
import type { Diagram } from '../../core/src/model';
import { thingId } from '../../core/tests/ids';
import { box, deck } from '../../core/tests/pptxDeck';
import { clear, click, key, open, press, shape, thing, type Opened } from './editorStage';

setupDom();
beforeAll(() => {
  // happy-dom draws no windows
  HTMLDialogElement.prototype.showModal = function showModal() {
    this.open = true;
  };
});
afterEach(clear);

const talk: Diagram = deck((layer) => [
  {
    ...freshShape('chart', thingId(layer), { x: 100, y: 100, width: 400, height: 300 }),
    id: thingId('c'),
  },
  box(thingId('b'), layer, { box: { x: 700, y: 100, width: 100, height: 100 } }),
]);
const PART = 'section[aria-label="Chart"]';
const chartIn = (editor: Opened): Chart | undefined => shape(editor.now(), 'c').chart;
const chosen = async (): Promise<Opened> => {
  const editor = await open({ defaultDiagram: talk });
  await press(thing('c'), 300, 250);
  return editor;
};
const field = (label: string): HTMLInputElement => {
  const found = one(`dialog input[aria-label="${label}"]`);
  if (!(found instanceof HTMLInputElement)) throw new Error('no field');
  return found;
};
const write = async (label: string, text: string): Promise<void> => {
  const into = field(label);
  into.value = text;
  into.dispatchEvent(new Event('input', { bubbles: true }));
  await flush();
};
const paste = async (label: string, text: string): Promise<boolean> => {
  const event = Object.assign(new Event('paste', { bubbles: true, cancelable: true }), {
    clipboardData: { getData: () => text },
  });
  const into = field(label);
  into.focus();
  into.dispatchEvent(event);
  await flush();
  return event.defaultPrevented;
};

test('is there for a chart, and not for other shapes', async () => {
  await chosen();
  expect(all(PART)).toHaveLength(1);
  await press(thing('b'), 750, 150);
  expect(all(PART)).toHaveLength(0);
});

test('changes the kind, and offers only what suits it', async () => {
  const editor = await chosen();
  const names = (): string[] => all(`${PART} input[type="checkbox"]`).map(() => 'box');
  expect(names()).toHaveLength(2);
  const select = one(`${PART} select`);
  if (!(select instanceof HTMLSelectElement)) throw new Error('no list');
  select.value = 'pie';
  select.dispatchEvent(new Event('change', { bubbles: true }));
  await flush();
  expect(chartIn(editor)?.as).toBe('pie');
  expect(names()).toHaveLength(1);
});

test('a number that is typed is seen at once, and undone in one step', async () => {
  const editor = await chosen();
  await click('Edit the numbers…');
  expect(field('Q1, 2025').value).toBe('32');
  await write('Q1, 2025', '9');
  await write('Q1, 2025', '99');
  expect(chartIn(editor)?.rows[0]?.values).toEqual([99, 41]);
  await write('Q1, 2025', 'nine');
  expect(chartIn(editor)?.rows[0]?.values).toEqual([undefined, 41]);
  expect(field('Q1, 2025').getAttribute('aria-invalid')).toBe('true');
  await click('Undo');
  expect(chartIn(editor)).toEqual(SAMPLE_CHART);
});

test('the free row and column make new ones', async () => {
  const editor = await chosen();
  await click('Edit the numbers…');
  await write('Name of row 5', 'Q5');
  await write('Q5, 2026', '7');
  await write('Name of column 3', '2027');
  await write('Q5, 2027', '8');
  expect(chartIn(editor)?.series).toEqual(['2025', '2026', '2027']);
  expect(chartIn(editor)?.rows.at(-1)).toEqual({ label: 'Q5', values: [undefined, 7, 8] });
  // And there is another free one after them
  expect(field('Name of row 6').value).toBe('');
});

test('cells of a spreadsheet are spread over the fields', async () => {
  const editor = await chosen();
  await click('Edit the numbers…');
  expect(await paste('Name of row 1', 'Jan\t1,200\t3\r\nFeb\t4\t5\r\n')).toBe(true);
  expect(chartIn(editor)?.rows.slice(0, 3)).toEqual([
    { label: 'Jan', values: [1200, 3] },
    { label: 'Feb', values: [4, 5] },
    { label: 'Q3', values: [38, 60] },
  ]);
  expect(field('Feb, 2026').value).toBe('5');
  // A single word is left to the field
  expect(await paste('Name of row 1', 'May')).toBe(false);
});

test('Enter goes to the field below', async () => {
  await chosen();
  await click('Edit the numbers…');
  field('Q1, 2026').focus();
  await key('Enter');
  expect(document.activeElement?.getAttribute('aria-label')).toBe('Q2, 2026');
});
