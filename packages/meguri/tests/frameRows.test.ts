/** The sizes that a frame can be given by name in the panel. */
import { afterEach, expect, test } from 'bun:test';

import { flush, setupDom } from '../../../tests/dom';
import { all } from '../../../tests/stage';
import { readDrawio } from '../../core/src/file/read';
import { cells, fileOf, vertex } from '../../core/tests/samples';
import { FRAME_SIZES, SIZE_GROUPS, sizeCalled, sizeNameOf } from '../src/frameSizes';
import { FRAME_WORDS } from '../src/frameWords';
import { canvas, clear, click, key, open, press, shape, thing, type Opened } from './editorStage';

setupDom();
afterEach(clear);

const PART = 'section[aria-label="Position and size"]';
const FRAME = 'container=1;collapsible=0;meguriClip=1;';
const start = async (width: number, height: number, style = FRAME): Promise<Opened> => {
  const size = `width="${String(width)}" height="${String(height)}"`;
  const inside = vertex('b', 'In it', '', 'x="20" y="30" width="80" height="40"').replace(
    'parent="1"',
    'parent="a"',
  );
  const editor = await open({
    defaultDiagram: await readDrawio(
      fileOf(cells(vertex('a', '', style, `x="100" y="50" ${size}`) + inside)),
    ),
  });
  await press(thing('a'), 100 + width / 2, 50 + height - 4);
  return editor;
};
const field = (): HTMLSelectElement | undefined =>
  all(`${PART} label`)
    .find((row) => row.textContent.startsWith('Size of the frame'))
    ?.querySelector('select') ?? undefined;
const choose = async (name: string): Promise<void> => {
  const select = field();
  if (select === undefined) throw new Error('no field for the size');
  select.value = name;
  select.dispatchEvent(new Event('change', { bubbles: true }));
  await flush();
};

test('a frame gets the size of a paper in one step, and what lies in it stays where it is', async () => {
  const editor = await start(300, 200);
  expect(field()?.selectedOptions[0]?.textContent).toBe('Another size');
  await choose('B4 (JIS)');
  expect(shape(editor.now(), 'a').box).toEqual({ x: 100, y: 50, width: 1012, height: 1433 });
  expect(shape(editor.now(), 'b').box).toEqual({ x: 20, y: 30, width: 80, height: 40 });
  expect(field()?.value).toBe('B4 (JIS)');
  expect(editor.edits()).toBe(1);
  canvas().focus();
  await key('z', { ctrlKey: true });
  expect(shape(editor.now(), 'a').box.width).toBe(300);
});

test('a frame is laid on its side, and keeps the name of its size', async () => {
  const editor = await start(390, 844);
  expect(field()?.value).toBe('iPhone 16e / 14');
  await click('Swap width and height');
  expect(shape(editor.now(), 'a').box).toEqual({ x: 100, y: 50, width: 844, height: 390 });
  expect(field()?.value).toBe('iPhone 16e / 14');
});

test('a shape that is no frame has no such sizes', async () => {
  await start(300, 200, '');
  expect(all(PART)).toHaveLength(1);
  expect(field()).toBeUndefined();
});

test('each size has a name of its own, by which it is found again', () => {
  const names = SIZE_GROUPS.flatMap((group) => FRAME_SIZES[group].map(([name]) => name));
  expect(new Set(names).size).toBe(names.length);
  names.forEach((name) => {
    const size = sizeCalled(name);
    expect(size === undefined ? undefined : sizeNameOf(size)).toBe(name);
  });
  expect(sizeCalled('A4')).toEqual({ width: 827, height: 1169 });
  // As files round them
  expect(sizeNameOf({ width: 1170, height: 826 })).toBe('A4');
  expect(sizeNameOf({ width: 500, height: 500 })).toBeUndefined();
  // One that stands so comes before one that lies on its side
  expect(sizeNameOf({ width: 1920, height: 1080 })).toBe('1920 × 1080');
  expect(sizeNameOf({ width: 1080, height: 1920 })).toBe('story');
  // Names that are words have one in each language
  Object.values(FRAME_WORDS).forEach(({ sizeNames }) => {
    expect(Object.keys(sizeNames).filter((name) => !names.includes(name))).toEqual([]);
  });
});
