/** The small rows of the format panel: a line as drawn by hand, a shape as a pattern, fonts, and how the speed goes. */
import { afterEach, describe, expect, spyOn, test } from 'bun:test';

import { flush, setupDom, waitFor } from '../../../tests/dom';
import { all, one } from '../../../tests/stage';
import type { Border } from '../../core/src/border';
import { readDrawio } from '../../core/src/file/read';
import type { Diagram, TextLook } from '../../core/src/model';
import { BOX, cells, fileOf, vertex } from '../../core/tests/samples';
import {
  canvas,
  clear,
  click,
  give as giveFiles,
  key,
  open,
  press,
  shape,
  thing,
} from './editorStage';

setupDom();
afterEach(() => {
  clear();
  localStorage.clear();
  Reflect.deleteProperty(globalThis, 'queryLocalFonts');
});

const opened = async (style = ''): Promise<() => Diagram> => {
  const more = vertex('b', 'Two', 'html=1;', 'x="300" y="0" width="80" height="40"');
  const { now } = await open({
    defaultDiagram: await readDrawio(
      fileOf(cells(vertex('a', 'One', `html=1;strokeColor=#333333;${style}`, BOX) + more)),
    ),
  });
  await press(thing('a'), 60, 30);
  return now;
};
/** The rows of one part of the panel. */
function rowsOf(part: string) {
  const inPart = `section[aria-label="${part}"]`;
  const labels = (): string[] =>
    all(`${inPart} label`).map((row) => (row.querySelector('span') ?? row).textContent.trim());
  const field = (label: string): HTMLInputElement | HTMLSelectElement => {
    const row = all(`${inPart} label`).find((each) => each.textContent.trim().startsWith(label));
    const found = row?.querySelector('input, select');
    if (found instanceof HTMLInputElement || found instanceof HTMLSelectElement) return found;
    throw new TypeError(`no field ${label}`);
  };
  return {
    inPart,
    labels,
    field,
    give: async (label: string, value: string): Promise<void> => {
      const to = field(label);
      to.value = value;
      const kind = to instanceof HTMLSelectElement ? 'change' : 'input';
      to.dispatchEvent(new Event(kind, { bubbles: true }));
      await flush();
    },
    check: async (label: string): Promise<void> => {
      field(label).click();
      await flush();
    },
  };
}
const undo = async (): Promise<void> => {
  canvas().focus();
  await key('z', { ctrlKey: true });
};
const isOff = (name: string): boolean =>
  all('button')
    .find(({ textContent }) => textContent === name)
    ?.hasAttribute('disabled') ?? true;

describe('a line as if drawn by hand', () => {
  const { give, check, labels, field } = rowsOf('Line and corners');
  const lineOf = async (): Promise<() => Border | undefined> => {
    const now = await opened();
    return () => shape(now(), 'a').look.border;
  };
  test('a brush, and the pen again', async () => {
    const border = await lineOf();
    await give('Drawn with', 'chalk');
    expect(border()).toEqual({ brush: 'chalk' });
    await give('Drawn with', 'pen');
    expect(border()).toBeUndefined();
  });
  test.each<[kind: string, widths: Border['widths'] & {}]>([
    [
      'both',
      [
        [0, 0],
        [0.5, 1],
        [1, 0],
      ],
    ],
    [
      'start',
      [
        [0, 0],
        [1, 1],
      ],
    ],
    [
      'end',
      [
        [0, 1],
        [1, 0],
      ],
    ],
    [
      'ends',
      [
        [0, 1],
        [0.5, 0.2],
        [1, 1],
      ],
    ],
  ])('widths that are ready: %s', async (kind, widths) => {
    const border = await lineOf();
    await give('Width along the line', kind);
    expect(border()?.widths).toEqual(widths);
    expect(field('Width along the line').value).toBe(kind);
    expect(labels().filter((label) => /^Place \d/u.test(label))).toHaveLength(widths.length);
    await give('Width along the line', 'even');
    expect(border()).toBeUndefined();
  });
  test('its own widths begin with ready ones, and stay in their order', async () => {
    const border = await lineOf();
    await give('Width along the line', 'both');
    await give('Width 2', '150');
    expect(border()?.widths).toEqual([
      [0, 0],
      [0.5, 1.5],
      [1, 0],
    ]);
    expect(field('Width along the line').value).toBe('own');
    // Not wider than twice, nor before the one before it
    await give('Width 2', '900');
    await give('Place 3', '20');
    expect(border()?.widths).toEqual([
      [0, 0],
      [0.5, 2],
      [0.5, 0],
    ]);
    await give('Place 1', '80');
    expect(border()?.widths?.[0]).toEqual([0.5, 0]);
  });
  test('a place more comes into the longest gap, up to 20, and two are left', async () => {
    const border = await lineOf();
    await give('Width along the line', 'start');
    expect(isOff('Remove a place')).toBe(true);
    await click('Add a place');
    expect(border()?.widths).toEqual([
      [0, 0],
      [0.5, 0.5],
      [1, 1],
    ]);
    await click('Remove a place');
    expect(border()?.widths).toEqual([
      [0, 0],
      [1, 1],
    ]);
    await Array.from({ length: 18 }).reduce<Promise<void>>(async (before) => {
      await before;
      await click('Add a place');
    }, Promise.resolve());
    expect(border()?.widths).toHaveLength(20);
    expect(isOff('Add a place')).toBe(true);
    const places = border()?.widths?.map(([at]) => at) ?? [];
    expect(places).toEqual(places.toSorted((a, b) => a - b));
  });
  test('wavers so far and so often; typing is one step to undo', async () => {
    const border = await lineOf();
    await check('Wavering');
    expect(border()).toEqual({ waver: { far: 3, often: 24 } });
    await give('How far it wavers', '1');
    await give('How far it wavers', '12');
    await give('Length of a wave', '1');
    expect(border()?.waver).toEqual({ far: 12, often: 2 });
    await undo();
    await undo();
    expect(border()?.waver).toEqual({ far: 3, often: 24 });
    await check('Wavering');
    expect(border()).toBeUndefined();
  });
});

describe('another shape as the pattern', () => {
  const { give, field } = rowsOf('Paints over the fill');
  test('is chosen in the list or on the drawing, and says how it lies', async () => {
    const now = await opened('fillColor=#00ff00;meguriPaints=dots 0:#ff0000;');
    const paint = () => shape(now(), 'a').look.paints?.[0];
    await give('Kind', 'shape');
    expect(paint()?.from).toBeUndefined();
    expect(field('Pattern').value).toBe('');
    await give('Pattern', 'b');
    expect(paint()?.from).toBe(shape(now(), 'b').id);
    await give('Size of each', '50');
    await give('Room between, across', '4');
    await give('Room between, down', '6');
    await give('Further by half', 'rows');
    expect(paint()).toMatchObject({ scale: 0.5, gap: 4, gapDown: 6, offset: 'rows' });
    await give('Further by half', 'none');
    expect(paint()?.offset).toBeUndefined();
  });
  test('the press on the drawing chooses it, and the button calls it off', async () => {
    const now = await opened('fillColor=#00ff00;meguriPaints=dots 0:#ff0000;');
    await give('Kind', 'shape');
    await click('Choose on the drawing');
    await click('Press the shape…');
    await click('Choose on the drawing');
    await press(thing('b'), 340, 20);
    expect(shape(now(), 'a').look.paints?.[0]?.from).toBe(shape(now(), 'b').id);
    expect(field('Pattern').value).toBe('b');
  });
});

describe('fonts', () => {
  const { inPart, give, field } = rowsOf('Text');
  const fontNow = (now: () => Diagram): Pick<TextLook, 'family' | 'fontSource'> => {
    const { family, fontSource } = shape(now(), 'a').textLook;
    return { family, fontSource };
  };
  test('one of this device by its name, without what a style sheet cannot have', async () => {
    const now = await opened();
    await give('Font', 'other…');
    await click('Use this font');
    expect(one(`${inPart} [role="status"]`).textContent).not.toBe('');
    await give('Name of the font', ' My "Font"; {x} ');
    expect(one(`${inPart} [role="status"]`).textContent).toBe('');
    await click('Use this font');
    expect(fontNow(now)).toEqual({ family: 'My Font x', fontSource: undefined });
    expect(field('Font').value).toBe('My Font x');
    expect(all('[role="group"][aria-label="Another font…"]')).toEqual([]);
  });
  test('one of Google and one at an address, which has to be safe', async () => {
    const now = await opened();
    // Nothing goes over the net here
    using net = spyOn(globalThis, 'fetch').mockRejectedValue(new Error('no net'));
    await give('Font', 'other…');
    await give('Where it is', 'google');
    await give('Name of the font', 'Zen Kaku Gothic');
    await click('Use this font');
    expect(fontNow(now)).toEqual({
      family: 'Zen Kaku Gothic',
      fontSource: 'https://fonts.googleapis.com/css?family=Zen+Kaku+Gothic:400,700',
    });
    await give('Font', 'other…');
    await give('Where it is', 'web');
    await give('Name of the font', 'Own');
    await give('Address of the font', 'http://a.example/own.woff2');
    await click('Use this font');
    expect(fontNow(now).family).toBe('Zen Kaku Gothic');
    await give('Address of the font', ' https://a.example/own.woff2 ');
    await click('Use this font');
    expect(fontNow(now)).toEqual({ family: 'Own', fontSource: 'https://a.example/own.woff2' });
    expect(net).toHaveBeenCalled();
    // Who has asked for it wants it from there
    expect(localStorage.getItem('meguri.fontHosts')).toContain('a.example');
    // A usual one comes from nowhere
    await give('Font', 'Georgia');
    expect(fontNow(now)).toEqual({ family: 'Georgia', fontSource: undefined });
  });
  test('a file comes into the drawing with its name, in one step, and goes again', async () => {
    const now = await opened();
    const before = fontNow(now);
    const file = Bun.file(
      Bun.resolveSync(
        '@expo-google-fonts/arimo/400Regular/Arimo_400Regular.ttf',
        `${import.meta.dir}/../../cli`,
      ),
    );
    await click('Open a font file…');
    await giveFiles([
      new File([await file.arrayBuffer()], 'a.ttf'),
      new File(['no font'], 'b.ttf'),
    ]);
    await waitFor(() => (now().fonts ?? []).length === 1);
    expect(fontNow(now).family).toBe('Arimo');
    expect(one('[role="alert"]').textContent).toContain('The file cannot be used');
    await undo();
    expect(now().fonts ?? []).toEqual([]);
    expect(fontNow(now)).toEqual(before);
    await key('y', { ctrlKey: true });
    await press(thing('a'), 60, 30);
    await click('Take “Arimo” out of the drawing');
    expect(now().fonts).toBeUndefined();
    // The text still asks for it: whoever has it sees it
    expect(fontNow(now).family).toBe('Arimo');
  });
  test('a browser that tells nothing of the fonts here says so', async () => {
    Object.assign(globalThis, { queryLocalFonts: () => Promise.resolve([]) });
    await opened();
    await click('List the fonts of this computer');
    await waitFor(() => all('[role="alert"]').length === 1);
    expect(one('[role="alert"]').textContent).toContain('did not tell the fonts');
  });
});
