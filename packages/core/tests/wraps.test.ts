/** Stacks that go on in another line, and sides that are never shorter or longer than something. */
import { describe, expect, test } from 'bun:test';

import type { Editor } from '../src/editor/editor';
import { patched, withText } from '../src/editor/edits';
import { STACK } from '../src/editor/newShapes';
import { placedAt } from '../src/editor/sizes';
import { slotAt, withLimit, withSizing, withStack } from '../src/editor/stacks';
import { readDiagram, writeDiagram } from '../src/file/open';
import { richOf, type Shape } from '../src/model';
import type { Sizing } from '../src/stack';
import { thingId } from './ids';
import { at, editing, frame, get, laid, made } from './stackSamples';

const PLAIN = { top: 0, right: 0, bottom: 0, left: 0 };
const ROW = { ...STACK, way: 'row', gap: 10, padding: PLAIN, wraps: true, align: 'start' } as const;
const tag = (id: string, width: number, height = 20, sizing?: Sizing): Shape =>
  made(thingId(id), [width, height], { sizing });
const wrapping = (width: number, change: Partial<Shape> = {}): Shape =>
  frame({
    box: { x: 0, y: 0, width, height: 100 },
    stack: ROW,
    sizing: { height: 'content' },
    ...change,
  });
const pull = (editor: Editor, width: number): void => {
  const { box } = get(editor.page(), 'frame');
  editor.edit((page) => placedAt(page, new Map([['frame', { ...box, width }]])));
};

describe('lines', () => {
  const TAGS = [tag('a', 60), tag('b', 50, 30), tag('c', 80), tag('d', 20)];
  test('begin where the row has no more room, and follow the width of the frame', () => {
    const editor = editing([wrapping(120), ...TAGS]);
    pull(editor, 121);
    expect(at(editor.page(), 'frame', 'a', 'b', 'c', 'd')).toEqual([
      [0, 0, 121, 60],
      [0, 0, 60, 20],
      [70, 0, 50, 30],
      [0, 40, 80, 20],
      [90, 40, 20, 20],
    ]);
    pull(editor, 230);
    expect(at(editor.page(), 'frame', 'd')).toEqual([
      [0, 0, 230, 60],
      [0, 40, 20, 20],
    ]);
    pull(editor, 30);
    // One that is wider than the frame has a line of its own
    expect(at(editor.page(), 'a', 'b', 'c', 'd').map(([x, y]) => [x, y])).toEqual([
      [0, 0],
      [0, 30],
      [0, 70],
      [0, 100],
    ]);
  });
  test('have a gap of their own, and what is lower stands in the middle of its line', () => {
    const page = laid([
      wrapping(120, { stack: { ...ROW, lineGap: 4, align: 'center', along: 'end' } }),
      ...TAGS,
    ]);
    expect(at(page, 'frame', 'a', 'b', 'c').map(([x, y]) => [x, y])).toEqual([
      [0, 0],
      [0, 5],
      [70, 0],
      [10, 34],
    ]);
    expect(get(page, 'frame').box.height).toBe(54);
  });
  test('without wrapping, and in a column, all stay in one', () => {
    const row = laid([wrapping(120, { stack: { ...ROW, wraps: undefined } }), ...TAGS]);
    expect(at(row, 'c').map(([x, y]) => [x, y])).toEqual([[130, 0]]);
    const column = laid([wrapping(120, { stack: { ...ROW, way: 'column' } }), ...TAGS]);
    expect(at(column, 'c').map(([x, y]) => [x, y])).toEqual([[0, 70]]);
  });
  test('cards that fill them are as wide as each other allows, from their least width on', () => {
    const card = (id: string): Shape =>
      tag(id, 10, 40, { width: 'fill', height: 'fill', leastWidth: 100 });
    const cards = ['a', 'b', 'c'].map(card);
    const editor = editing([wrapping(300, { sizing: undefined }), ...cards]);
    pull(editor, 230);
    expect(at(editor.page(), 'a', 'b', 'c')).toEqual([
      [0, 0, 110, 45],
      [120, 0, 110, 45],
      [0, 55, 230, 45],
    ]);
    pull(editor, 320);
    expect(at(editor.page(), 'a', 'b', 'c')).toEqual([
      [0, 0, 100, 100],
      [110, 0, 100, 100],
      [220, 0, 100, 100],
    ]);
  });
  test('something is dropped into the line under the pointer', () => {
    const editor = editing([wrapping(120), ...TAGS]);
    pull(editor, 121);
    const scene = editor.scene();
    const home = scene.placed.get(thingId('frame'));
    if (home === undefined) throw new Error('no frame');
    const slots = [
      { x: 5, y: 5 },
      { x: 115, y: 5 },
      { x: 5, y: 50 },
      { x: 60, y: 50 },
      { x: 118, y: 50 },
      { x: 5, y: 200 },
    ].map((point) => slotAt(scene, home, point));
    expect(slots).toEqual(['a', 'c', 'c', 'd', undefined, undefined]);
  });
});

describe('limits', () => {
  test('a text grows up to its most width, and then goes on below', () => {
    const text = made(thingId('a'), [40, 20], {
      parent: thingId('layer'),
      sizing: { width: 'content', height: 'content', leastWidth: 50, mostWidth: 100 },
    });
    const wraps = { ...text, textLook: { ...text.textLook, wraps: true } };
    const editor = editing([wraps]);
    editor.edit((page) => withText(page, 'a', richOf('a')));
    const small = get(editor.page(), 'a').box;
    expect(small.width).toBe(50);
    editor.edit((page) => withText(page, 'a', richOf('many words that have no room in one line')));
    const large = get(editor.page(), 'a').box;
    expect(large.width).toBe(100);
    expect(large.height).toBeGreaterThan(small.height * 2);
  });
  test('what one cannot take of the room goes to the others', () => {
    const page = laid([
      wrapping(320, { stack: { ...ROW, wraps: undefined } }),
      tag('a', 9, 20, { width: 'fill', mostWidth: 40 }),
      tag('b', 9, 20, { width: 'fill' }),
      tag('c', 9, 20, { width: 'fill', leastWidth: 160 }),
    ]);
    expect(['a', 'b', 'c'].map((id) => get(page, id).box.width)).toEqual([40, 100, 160]);
  });
  test('a frame that is as large as its content wraps at its most width', () => {
    const sizing: Sizing = { width: 'content', height: 'content', mostWidth: 100 };
    const page = laid([wrapping(10, { sizing }), tag('a', 60), tag('b', 60)]);
    expect(at(page, 'frame', 'b')).toEqual([
      [0, 0, 100, 50],
      [0, 30, 60, 20],
    ]);
  });
  test('go with what the side goes by, and are kept in both forms of files', async () => {
    const editor = editing([wrapping(120, { stack: STACK }), tag('a', 60)]);
    editor.edit((page) => withStack(page, ['frame'], { way: 'row', wraps: true, lineGap: 6 }));
    editor.edit((page) => withLimit(page, ['a', 'frame'], ['height', 'least'], 70));
    // A side with a length of its own has none
    expect(get(editor.page(), 'a').sizing).toBeUndefined();
    editor.edit((page) => withSizing(page, ['a'], 'width', 'fill'));
    editor.edit((page) => withLimit(page, ['a'], ['width', 'most'], 50));
    expect(get(editor.page(), 'a').box.width).toBe(50);
    const files = (['json', 'drawio'] as const).map((form) => writeDiagram(editor.diagram(), form));
    const again = await Promise.all(files.map((file) => readDiagram(file)));
    again.forEach(({ pages }) => {
      const things = new Map(pages[0]?.things.map((thing) => [thing.id, thing]));
      expect(things.get(thingId('a'))).toMatchObject({
        sizing: { width: 'fill', mostWidth: 50 },
      });
      expect(things.get(thingId('frame'))).toMatchObject({
        stack: { way: 'row', wraps: true, lineGap: 6 },
        sizing: { height: 'content', leastHeight: 70 },
      });
    });
    editor.edit((page) =>
      patched(page, ['a'], (thing) =>
        thing.kind === 'shape' ? { ...thing, box: { ...thing.box, width: 90 } } : thing,
      ),
    );
    expect(get(editor.page(), 'a')).toMatchObject({ sizing: undefined, box: { width: 90 } });
  });
});
