/** The part of the format panel for the line around a shape and its corners. */
import { afterEach, expect, test } from 'bun:test';

import { flush, setupDom } from '../../../tests/dom';
import { all, one } from '../../../tests/stage';
import { readDrawio } from '../../core/src/file/read';
import { BOX, cells, fileOf, vertex } from '../../core/tests/samples';
import { canvas, clear, key, open, press, shape, thing, type Opened } from './editorStage';

setupDom();
afterEach(clear);

const PART = 'section[aria-label="Line and corners"]';
const opened = async (style: string, form = ''): Promise<Opened> => {
  const second = vertex(
    'b',
    'Two',
    `html=1;strokeWidth=4;`,
    'x="300" y="0" width="80" height="40"',
  );
  const cell = vertex('a', 'One', `${form}html=1;strokeColor=#333333;${style}`, BOX);
  const got = await open({ defaultDiagram: await readDrawio(fileOf(cells(cell + second))) });
  await press(thing('a'), 60, 30);
  return got;
};
const rows = (): string[] => all(`${PART} label`).map((row) => row.textContent.trim());
function field(label: string): HTMLInputElement | HTMLSelectElement {
  const row = all(`${PART} label`).find((each) => each.textContent.trim().startsWith(label));
  const found = row?.querySelector('input, select');
  if (found instanceof HTMLInputElement || found instanceof HTMLSelectElement) return found;
  throw new TypeError(`no field ${label}`);
}
async function give(label: string, value: string): Promise<void> {
  const to = field(label);
  to.value = value;
  const kind = to instanceof HTMLSelectElement ? 'change' : 'input';
  to.dispatchEvent(new Event(kind, { bubbles: true }));
  await flush();
}
async function check(label: string): Promise<void> {
  field(label).click();
  await flush();
}
const isOpen = (): boolean => one(`${PART} details`).hasAttribute('open');

test('is closed for a usual shape, and open where something is set', async () => {
  await opened('');
  expect(isOpen()).toBe(false);
  clear();
  await opened('meguriLinePlace=inside;');
  expect(isOpen()).toBe(true);
  clear();
  await opened('rounded=1;meguriCornerSmooth=0.5;');
  expect(isOpen()).toBe(true);
});
test('shows only what the shape can have', async () => {
  await opened('strokeColor=none;');
  expect(rows()).toEqual([]);
  clear();
  await opened('', 'ellipse;');
  expect(rows().some((row) => row.startsWith('Line lies'))).toBe(true);
  expect(rows()).not.toContain('A width for each side');
  clear();
  await opened('rounded=1;');
  expect(rows()).toContain('A width for each side');
  expect(rows()).toContain('A radius for each corner');
  clear();
  // By hand there is only the usual line
  await opened('sketch=1;');
  expect(all(PART)).toHaveLength(0);
});
test('changes the line, and one step back takes it away again', async () => {
  const { now } = await opened('');
  await give('Line lies', 'outside');
  await give('Line corners', 'miter');
  await give('Line ends', 'square');
  const looks = (): unknown => shape(now(), 'a').look.border;
  expect(looks()).toEqual({ place: 'outside', join: 'miter', cap: 'square' });
  await give('Line lies', 'center');
  await give('Line corners', 'round');
  await give('Line ends', 'flat');
  expect(looks()).toBeUndefined();
  canvas().focus();
  await key('z', { ctrlKey: true });
  expect(looks()).toEqual({ cap: 'square' });
});
test('gives each side its width, starting with the one of all', async () => {
  const { now } = await opened('strokeWidth=3;');
  await check('A width for each side');
  const sides = (): unknown => shape(now(), 'a').look.border?.sides;
  expect(sides()).toEqual({ top: 3, right: 3, bottom: 3, left: 3 });
  await give('Left', '0');
  await give('Bottom', '6');
  expect(sides()).toEqual({ top: 3, right: 3, bottom: 6, left: 0 });
  await check('A width for each side');
  expect(sides()).toBeUndefined();
});
test('gives each corner its radius, starting with the one of all', async () => {
  const { now } = await opened('rounded=1;absoluteArcSize=1;arcSize=20;');
  await check('A radius for each corner');
  await give('Top right', '0');
  await give('Bottom left', '25');
  const { params } = shape(now(), 'a');
  expect(params).toMatchObject({
    meguriRadiusTopLeft: 10,
    meguriRadiusTopRight: 0,
    meguriRadiusBottomRight: 10,
    meguriRadiusBottomLeft: 25,
  });
  await give('Smooth corners', '60');
  expect(shape(now(), 'a').params['meguriCornerSmooth']).toBeCloseTo(0.6);
  await check('A radius for each corner');
  expect(Object.keys(shape(now(), 'a').params)).not.toContain('meguriRadiusTopLeft');
});
test('sets the dashes as they are seen, whatever the width of the line', async () => {
  const { now } = await opened('strokeWidth=2;dashed=1;dashPattern=4 3;');
  expect(field('Dash length').value).toBe('8');
  await give('Dash gap', '10');
  expect(shape(now(), 'a').look).toMatchObject({ dash: [8, 10], dashStays: true });
});
test('changes all of the chosen shapes, and each keeps what it had besides', async () => {
  const { now } = await opened('meguriLineCorners=bevel;');
  canvas().focus();
  await key('a', { ctrlKey: true });
  await give('Line lies', 'inside');
  expect(shape(now(), 'a').look.border).toEqual({ place: 'inside', join: 'bevel' });
  expect(shape(now(), 'b').look.border).toEqual({ place: 'inside' });
});
