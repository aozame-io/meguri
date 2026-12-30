/** The part of the panel for the form of a shape, the signs that pull it, and where its text stands. */
import { afterEach, describe, expect, test } from 'bun:test';

import { flush, setupDom, waitFor } from '../../../tests/dom';
import { all, one } from '../../../tests/stage';
import { readDrawio } from '../../core/src/file/read';
import { writeDrawio } from '../../core/src/file/write';
import type { Diagram, Shape } from '../../core/src/model';
import { raysOf } from '../../core/src/shapes/rays';
import { cells, fileOf, vertex } from '../../core/tests/samples';
import { wordsOf } from '../src/words';
import {
  canvas,
  clear,
  key,
  onScreen,
  open,
  pointer,
  press,
  shape,
  thing,
  type Opened,
} from './editorStage';

setupDom();
afterEach(clear);
const FORM = 'Details of the form';

const drawn = (...styles: readonly string[]): Promise<Diagram> =>
  readDrawio(
    fileOf(
      cells(
        styles
          .map((style, i) =>
            vertex(
              `s${String(i)}`,
              'Text',
              style,
              `x="${String(i * 200)}" y="0" width="160" height="100"`,
            ),
          )
          .join(''),
      ),
    ),
  );
const start = async (...styles: readonly string[]): Promise<Opened> => {
  const opened = await open({ defaultDiagram: await drawn(...styles) });
  await press(thing('s0'), 80, 50);
  return opened;
};
const rowOf = (part: string, label: string): Element | undefined =>
  all(`section[aria-label="${part}"] label`).find((row) => row.textContent.startsWith(label));
const fieldOf = (part: string, label: string): HTMLInputElement | HTMLSelectElement => {
  const field = rowOf(part, label)?.querySelector<HTMLInputElement | HTMLSelectElement>(
    'input, select',
  );
  if (field === undefined || field === null) throw new Error(`no field ${label}`);
  return field;
};
const change = async (part: string, label: string, value: string): Promise<void> => {
  const field = fieldOf(part, label);
  field.value = value;
  field.dispatchEvent(new Event('input', { bubbles: true }));
  field.dispatchEvent(new Event('change', { bubbles: true }));
  await flush();
};
const check = async (part: string, label: string): Promise<void> => {
  fieldOf(part, label).click();
  await flush();
};
const again = async (diagram: Diagram): Promise<Shape> =>
  shape(await readDrawio(writeDrawio(diagram)), 's0');
const levers = (): (string | undefined)[] =>
  all('[data-lever]').map(({ dataset }) => dataset['lever']);
/** Takes a sign by its middle, and pulls it so far over the sheet. */
const pull = async (name: string, by: readonly [number, number]): Promise<void> => {
  const sign = one(`[data-lever="${name}"]`);
  const [x, y] = onScreen(50, 50);
  const [toX, toY] = onScreen(50 + by[0], 50 + by[1]);
  pointer('pointerdown', sign, [x, y]);
  pointer('pointermove', canvas(), [(x + toX) / 2, (y + toY) / 2]);
  pointer('pointermove', canvas(), [toX, toY]);
  pointer('pointerup', canvas(), [toX, toY]);
  await flush();
};

describe('corners', () => {
  test('of a star are a number, and so is how deep it goes in', async () => {
    const editor = await start('shape=mxgraph.basic.star;');
    expect([fieldOf(FORM, 'Corners').value, fieldOf(FORM, 'Inner radius').value]).toEqual([
      '5',
      '38',
    ]);
    await change(FORM, 'Corners', '9');
    await change(FORM, 'Inner radius', '100');
    expect(raysOf(shape(editor.now(), 's0'))).toEqual({ corners: 9, inner: 1 });
    expect(raysOf(await again(editor.now()))).toEqual({ corners: 9, inner: 1 });
    await key('z', { ctrlKey: true });
    await waitFor(() => fieldOf(FORM, 'Inner radius').value === '38');
    expect(raysOf(shape(editor.now(), 's0'))?.corners).toBe(9);
  });
  test('of all chosen stars change, and nothing of the others', async () => {
    const editor = await start('shape=mxgraph.basic.star;', '', 'shape=mxgraph.basic.pentagon;');
    canvas().focus();
    await key('a', { ctrlKey: true });
    await change(FORM, 'Corners', '7');
    expect(['s0', 's1', 's2'].map((id) => raysOf(shape(editor.now(), id)))).toEqual([
      { corners: 7, inner: 0.382 },
      undefined,
      { corners: 7, inner: 1 },
    ]);
  });
  test('are not asked for where there are none', async () => {
    await start('ellipse;');
    expect(rowOf(FORM, 'Corners')).toBeUndefined();
  });
});

describe('the signs on the drawing', () => {
  test('are there for the only chosen shape that has something to pull', async () => {
    await start('shape=callout;', '');
    expect(levers()).toEqual(['size', 'position', 'position2', 'base']);
    await press(thing('s1'), 280, 50);
    expect(levers()).toEqual([]);
    await key('a', { ctrlKey: true });
    expect(levers()).toEqual([]);
  });
  test('go with the pointer, in one step, and the panel says it', async () => {
    const editor = await start('shape=callout;size=30;');
    await pull('size', [0, -20]);
    expect(editor.edits()).toBe(1);
    expect(shape(editor.now(), 's0').params['size']).toBe(50);
    expect(fieldOf(FORM, 'Measure of the form').value).toBe('50');
    await key('z', { ctrlKey: true });
    expect(shape(editor.now(), 's0').params['size']).toBe(30);
  });
  test('only the way along counts, and it ends at the end', async () => {
    const editor = await start('shape=singleArrow;arrowSize=0.25;arrowWidth=0.5;');
    await pull('arrowSize', [-16, 70]);
    expect(shape(editor.now(), 's0').params['arrowSize']).toBe(0.35);
    await pull('arrowSize', [900, 0]);
    expect(shape(editor.now(), 's0').params['arrowSize']).toBe(0);
  });
  test('of a turned and mirrored shape they go where it is seen to go', async () => {
    const editor = await start('shape=cylinder3;size=10;rotation=90;');
    // What was down is to the left now, and the lid is twice as deep as its number
    await pull('size', [-20, 0]);
    expect(shape(editor.now(), 's0').params['size']).toBe(20);
    clear();
    const other = await start('shape=hexagon;fixedSize=1;size=20;flipH=1;');
    await pull('size', [-10, 0]);
    expect(shape(other.now(), 's0').params['size']).toBe(30);
  });
  test('Escape takes it back', async () => {
    const editor = await start('shape=callout;size=30;');
    const before = thing('s0').innerHTML;
    pointer('pointerdown', one('[data-lever="size"]'), onScreen(50, 50));
    pointer('pointermove', canvas(), onScreen(50, 20));
    await flush();
    expect(thing('s0').innerHTML).not.toBe(before);
    await key('Escape');
    expect(thing('s0').innerHTML).toBe(before);
    expect(editor.edits()).toBe(0);
  });
  test('round corners have one for their radius', async () => {
    const editor = await start('rounded=1;absoluteArcSize=1;arcSize=20;');
    await pull('arcSize', [15, 0]);
    expect(shape(editor.now(), 's0').params).toMatchObject({ absoluteArcSize: 1, arcSize: 50 });
  });
  test('a drawing that is only read has none, nor has a very small shape', async () => {
    await open({ defaultDiagram: await drawn('shape=callout;'), readOnly: true });
    await press(thing('s0'), 80, 50);
    expect(levers()).toEqual([]);
    clear();
    await start('shape=callout;');
    await key('0', { ctrlKey: true });
    expect(levers()).toHaveLength(4);
    await [1, 2, 3, 4, 5, 6].reduce(async (before) => {
      await before;
      await key('-', { ctrlKey: true });
    }, Promise.resolve());
    expect(levers()).toEqual([]);
  });
});

describe('the fields for the form', () => {
  test('a part of a side is told in percent', async () => {
    const editor = await start('shape=singleArrow;arrowSize=0.25;arrowWidth=0.5;');
    expect(fieldOf(FORM, 'Length of the head').value).toBe('25');
    await change(FORM, 'Length of the head', '40');
    expect(shape(editor.now(), 's0').params['arrowSize']).toBe(0.4);
  });
  test('each chosen shape that has the number gets it, within its own limits', async () => {
    const editor = await start('shape=note;size=20;', 'shape=card;size=10;', '');
    await press(thing('s1'), 280, 50, { shiftKey: true });
    await press(thing('s2'), 480, 50, { shiftKey: true });
    await change(FORM, 'Measure of the form', '45');
    expect(['s0', 's1', 's2'].map((id) => shape(editor.now(), id).params['size'])).toEqual([
      45,
      45,
      undefined,
    ]);
  });
  test('angles are told in degrees', async () => {
    const editor = await start('shape=mxgraph.basic.pie;startAngle=0.25;endAngle=0.5;');
    expect(fieldOf(FORM, 'From the angle').value).toBe('90');
    await change(FORM, 'To the angle', '270');
    expect(shape(editor.now(), 's0').params['endAngle']).toBe(0.75);
  });
  test('shine, a second edge and a gap to the lines are drawn and kept in the file', async () => {
    const editor = await start('');
    const before = thing('s0').innerHTML;
    await check(FORM, 'Glass shine');
    const shining = thing('s0').innerHTML;
    expect(shining).not.toBe(before);
    await check(FORM, 'Second edge inside');
    expect(thing('s0').innerHTML).not.toBe(shining);
    await change(FORM, 'Gap to the lines', '12');
    const { params } = await again(editor.now());
    expect(params).toMatchObject({
      glass: 1,
      double: 1,
      perimeterSpacing: 12,
    });
    await check(FORM, 'Glass shine');
    expect(shape(editor.now(), 's0').params['glass']).toBe(0);
  });
  test('what cannot shine or have a second edge is not asked', async () => {
    await start('ellipse;fillColor=none;');
    expect(rowOf(FORM, 'Glass shine')).toBeUndefined();
    expect(rowOf(FORM, 'Second edge inside')).toBeUndefined();
  });
});

describe('the place of the text', () => {
  test('each of the nine is taken, told again, and kept in the file', async () => {
    const editor = await start('whiteSpace=wrap;');
    const places = Array.from(
      fieldOf('Text', 'Place of the text').querySelectorAll('option'),
      ({ value }) => value,
    );
    const seen = await places.reduce<Promise<string[]>>(async (before, place) => {
      const done = await before;
      await change('Text', 'Place of the text', place);
      expect(fieldOf('Text', 'Place of the text').value).toBe(place);
      const { beside, align, valign } = shape(editor.now(), 's0').textLook;
      const read = await again(editor.now());
      expect(read.textLook).toMatchObject({ beside, align, valign });
      return [...done, JSON.stringify(beside)];
    }, Promise.resolve([]));
    expect(new Set(seen).size).toBe(9);
  });
  test('down and to the left, which the file says as others do', async () => {
    const editor = await start('whiteSpace=wrap;');
    await change('Text', 'Text direction', 'vertical-rl');
    const { textLook } = await again(editor.now());
    expect(textLook.direction).toBe('vertical-rl');
    await change('Text', 'Text direction', 'across');
    expect(shape(editor.now(), 's0').textLook.direction).toBeUndefined();
  });
  test('upwards, without breaks, and with colors behind and around', async () => {
    const editor = await start('whiteSpace=wrap;');
    await change('Text', 'Text direction', 'up');
    await check('Text', 'Break long lines');
    await check('Text', 'Behind the text');
    await check('Text', 'Frame of the text');
    const told = { sideways: true, wraps: false, back: '#ffffff', edge: '#000000' };
    expect(shape(editor.now(), 's0').textLook).toMatchObject(told);
    const { textLook } = await again(editor.now());
    expect(textLook).toMatchObject(told);
  });
  test('a lane keeps its title where it is', async () => {
    await start('swimlane;');
    expect(rowOf('Text', 'Place of the text')).toBeUndefined();
    expect(rowOf('Text', 'Behind the text')).toBeDefined();
  });
});

test('every language has a name for all of it', () => {
  const [en, ja, zh] = [
    wordsOf('en', undefined),
    wordsOf('ja', undefined),
    wordsOf('zh', undefined),
  ];
  expect(Object.keys(ja.levers)).toEqual(Object.keys(en.levers));
  expect(Object.keys(zh.levers)).toEqual(Object.keys(en.levers));
  expect(Object.values(en.levers).filter((name) => name === '')).toEqual([]);
});
