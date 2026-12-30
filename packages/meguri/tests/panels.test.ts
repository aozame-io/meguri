/** What stands around the drawing: the bar, the shapes, the format panel, the pages, and the props. */
import { afterEach, beforeAll, describe, expect, test } from 'bun:test';

import { flush, setupDom, waitFor } from '../../../tests/dom';
import { all, draw, named, one } from '../../../tests/stage';
import { readDrawio } from '../../core/src/file/read';
import { newDiagram, type Diagram, type Line } from '../../core/src/model';
import { thingId } from '../../core/tests/ids';
import { cells, fileOf, PAIR } from '../../core/tests/samples';
import { DiagramEditor } from '../src/diagramEditor';
import {
  canvas,
  clear,
  click,
  key,
  onScreen,
  open,
  pointer,
  press,
  said,
  shape,
  textsOf,
  thing,
  thingsOf,
  titleOf,
} from './editorStage';

setupDom();
let pair: Diagram;
beforeAll(async () => {
  pair = await readDrawio(fileOf(cells(PAIR)));
});
afterEach(clear);

const field = (label: string): HTMLInputElement | HTMLSelectElement => {
  // The windows of the lists have fields too, which nobody sees while they are closed
  const rows = all('label').filter(
    (el) => el.closest('dialog:not([open])') === null && el.textContent.startsWith(label),
  );
  // “Width” is not “Width by”
  const row = rows.find((el) => el.firstElementChild?.textContent === label) ?? rows[0];
  const found = row?.querySelector<HTMLInputElement | HTMLSelectElement>('input, select');
  if (found === null || found === undefined) throw new Error(`no field ${label}`);
  return found;
};
const change = async (label: string, value: string): Promise<void> => {
  const found = field(label);
  found.value = value;
  found.dispatchEvent(
    new Event(found.tagName === 'SELECT' ? 'change' : 'input', { bubbles: true }),
  );
  await flush();
};
const check = async (label: string): Promise<void> => {
  field(label).click();
  await flush();
};
const menu = async (name: string, item: string): Promise<void> => {
  await click(name);
  const found = all('button, [role="menuitem"]').find((el) => titleOf(el) === item);
  if (found === undefined) throw new Error(`no item ${item}`);
  found.click();
  await flush();
};

describe('the shapes', () => {
  test('a press puts one in the middle, chosen, and the next one beside it', async () => {
    const editor = await open({ defaultDiagram: newDiagram('One') });
    await click('Cylinder');
    await click('Cylinder');
    const [first, second] = thingsOf(editor.now());
    expect(first).toMatchObject({ kind: 'shape', shape: 'cylinder' });
    expect(
      second?.kind === 'shape' && first?.kind === 'shape' && second.box.x !== first.box.x,
    ).toBe(true);
    expect(said()).toBe('Cylinder, 2 of 2');
  });
  test('a mouse drags one to its place, and one let go beside the drawing is none', async () => {
    const editor = await open({ diagram: pair });
    const button = named('Cloud');
    pointer('pointerdown', button, [5, 5]);
    pointer('pointermove', button, onScreen(300, 300));
    await flush();
    // It is shown there while it is dragged
    expect(all('[data-thing]')).toHaveLength(4);
    pointer('pointerup', button, onScreen(300, 300));
    await flush();
    expect(thingsOf(editor.now()).at(-1)).toMatchObject({ shape: 'cloud' });
    expect(editor.edits()).toBe(1);
    pointer('pointerdown', button, [5, 5]);
    pointer('pointermove', button, [400, 400]);
    pointer('pointerup', button, [4000, 400]);
    pointer('pointerdown', button, [5, 5]);
    pointer('pointermove', button, [400, 400]);
    pointer('pointercancel', button, [400, 400]);
    await flush();
    expect(all('[data-thing]')).toHaveLength(4);
    expect(editor.edits()).toBe(1);
  });
});

describe('the format panel', () => {
  test('changes the look of what is chosen, and typing a number is one step', async () => {
    const editor = await open({ diagram: pair });
    await press(thing('b'), 350, 70);
    await change('Line width', '3');
    await change('Line width', '35');
    await change('Dashes', 'dashed');
    await check('Shadow');
    expect(shape(editor.now(), 'b').look).toMatchObject({
      strokeWidth: 35,
      dash: [3, 3],
      shadow: true,
    });
    await click('Undo');
    await click('Undo');
    await click('Undo');
    expect(shape(editor.now(), 'b').look).toMatchObject({
      strokeWidth: 1,
      dash: [],
      shadow: false,
    });
  });
  test('the radius of the corners and the look of the shadow', async () => {
    const editor = await open({ diagram: pair });
    await press(thing('a'), 100, 70);
    expect(field('Corner radius').value).toBe('9');
    expect(() => field('Shadow blur')).toThrow();
    await check('Shadow');
    await change('Corner radius', '5');
    await change('Shadow blur', '12');
    await change('Shadow Y', '-4');
    await change('Shadow opacity', '40');
    expect(shape(editor.now(), 'a')).toMatchObject({
      params: { absoluteArcSize: 1, arcSize: 10 },
      look: { shade: { color: '#000000', opacity: 0.4, x: 2, y: -4, blur: 12 } },
    });
    await click('Undo');
    await click('Undo');
    expect(shape(editor.now(), 'a').look.shade).toMatchObject({ opacity: 0.25, y: 3, blur: 12 });
    await check('Rounded corners');
    expect(() => field('Corner radius')).toThrow();
  });
  test('text, place and turn', async () => {
    const editor = await open({ diagram: pair });
    await press(thing('b'), 350, 70);
    await click('Bold');
    await click('Left');
    await change('Text size', '24');
    await change('Vertical', 'bottom');
    await change('X', '500');
    await change('Width', '0');
    await change('Rotation', '45');
    expect(shape(editor.now(), 'b')).toMatchObject({
      rotation: 45,
      box: { x: 500, y: 40, width: 1 },
      textLook: { bold: true, align: 'left', size: 24, valign: 'bottom' },
    });
  });
  test('the place in a container is told from its corner', async () => {
    const inner = `<mxCell id="i" value="" style="rounded=0;" vertex="1" parent="s"><mxGeometry x="20" y="30" width="60" height="40" as="geometry"/></mxCell>`;
    const outer = `<mxCell id="s" value="" style="rounded=0;container=1;" vertex="1" parent="1"><mxGeometry x="100" y="50" width="200" height="200" as="geometry"/></mxCell>`;
    const editor = await open({ diagram: await readDrawio(fileOf(cells(outer + inner))) });
    await press(thing('i'), 130, 90);
    expect(field('X').value).toBe('20');
    await change('Y', '10');
    expect(shape(editor.now(), 'i').box).toMatchObject({ x: 20, y: 10 });
  });
  test('two numbers of the place that change at once are both kept', async () => {
    const editor = await open({ diagram: pair });
    await press(thing('b'), 350, 70);
    await Promise.all([change('Width', '360'), change('Height', '640')]);
    expect(shape(editor.now(), 'b').box).toMatchObject({ width: 360, height: 640 });
  });
  test('corners, and how much shows through', async () => {
    const editor = await open({ diagram: pair });
    await press(thing('a'), 60, 60);
    await check('Rounded corners');
    await change('Opacity', '40');
    expect(shape(editor.now(), 'a').look).toMatchObject({ rounded: false, opacity: 0.4 });
  });
  test('no fill, and a fill again', async () => {
    const editor = await open({ diagram: pair });
    await press(thing('b'), 350, 70);
    const boxes = all('input[type="checkbox"]');
    boxes[0]?.click();
    await flush();
    expect(shape(editor.now(), 'b').look.fill).toBeUndefined();
    all('input[type="checkbox"]')[0]?.click();
    await flush();
    expect(shape(editor.now(), 'b').look.fill).toBe('#ffffff');
  });
  test('the way of a line and its ends', async () => {
    const editor = await open({ diagram: pair });
    await press(thing('l'), 230, 70);
    await change('Route', 'curved');
    await change('Start', 'diamondHollow');
    await change('End', 'none');
    const line = thingsOf(editor.now()).find((one_): one_ is Line => one_.kind === 'line');
    expect(line).toMatchObject({
      curved: true,
      route: 'orthogonal',
      start: { head: 'diamond', filled: false },
      end: { head: 'none' },
    });
  });
  test('with nothing chosen it is the page', async () => {
    const editor = await open({ diagram: pair });
    await check('Grid');
    await change('Grid size', '25');
    expect(editor.now().pages[0]).toMatchObject({ grid: false, gridSize: 25 });
  });
});

describe('the bar', () => {
  test('duplicate, order, delete and the zoom', async () => {
    // As wide as the bar needs to have all of its buttons
    const editor = await open({ diagram: pair }, 1200);
    await press(thing('a'), 60, 60);
    await click('Duplicate');
    expect(textsOf(editor.now())).toEqual(['One', 'Two', 'goes', 'One']);
    await menu('Order and groups', 'Send to back');
    expect(thingsOf(editor.now())[1]?.id).toBe(thingId('a'));
    await click('Delete');
    expect(textsOf(editor.now())).toEqual(['One', 'Two', 'goes']);
    const scale = (): string => one('[title="Zoom to 100%"]').textContent;
    await click('Zoom in');
    expect(scale()).toBe('125%');
    await click('125%');
    expect(scale()).toBe('100%');
    await click('Zoom out');
    expect(scale()).toBe('75%');
    await click('Show everything');
    expect(scale()).toBe('100%');
  });
});

test('pages are added, named, shown and taken away', async () => {
  const editor = await open({ diagram: pair });
  await click('Add a page');
  expect(all('[data-thing]')).toEqual([]);
  await click('Name of the page');
  const input = one('nav input');
  if (!(input instanceof HTMLInputElement)) throw new TypeError('no field');
  input.value = 'Later';
  input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
  await flush();
  expect(editor.now().pages.map((page) => page.name)).toEqual(['Page 1', 'Later']);
  await click('Page 1');
  expect(one('nav [aria-current]').textContent).toBe('Page 1');
  expect(all('[data-thing]')).toHaveLength(3);
  await click('Delete this page');
  expect(editor.now().pages).toHaveLength(1);
});

describe('the props', () => {
  test('read only, nothing can be changed, only seen and downloaded', async () => {
    const editor = await open({ diagram: pair, readOnly: true });
    expect(all('aside')).toEqual([]);
    expect(all('[aria-label="Undo"], [aria-label="Add a page"]')).toEqual([]);
    await press(thing('a'), 60, 60);
    await key('Delete');
    await key('x');
    expect(all('textarea, [data-handle]')).toEqual([]);
    expect(editor.edits()).toBe(0);
  });
  test('another drawing is opened, and the one it passed on itself is not opened again', async () => {
    const editor = await open({ diagram: pair });
    await press(thing('a'), 60, 60);
    await key('Delete');
    const again = (diagram: Diagram): Promise<void> => {
      draw(DiagramEditor, { label: 'Test', locale: 'en', diagram });
      return flush();
    };
    await again(editor.now());
    expect(named('Undo')).toHaveProperty('disabled', false);
    await again(pair);
    await waitFor(() => all('[data-thing]').length === 3);
    // The bar is drawn after the drawing
    await waitFor(() => named('Undo').matches(':disabled'));
  });
  test('the words of the locale, and the app’s own', async () => {
    await open({ diagram: pair, locale: 'ja-JP', words: { shapes: '部品' } });
    expect(named('元に戻す')).toBeDefined();
    expect(named('部品')).toBeDefined();
    expect(canvas().getAttribute('aria-label')).toBe('図');
  });
});
