/** Another form for a shape, what new things look like, and pictures of a part of the page. */
import { expect, test } from 'bun:test';

import type { ThingId } from '../src/brands';
import { drawSvg } from '../src/draw/svg';
import { guessed } from '../src/draw/text';
import { createCommands } from '../src/editor/commands';
import { createEditor } from '../src/editor/editor';
import { withLook, withTextLook } from '../src/editor/edits';
import { isForm } from '../src/editor/kinds';
import { sizeOf } from '../src/editor/newShapes';
import { readDrawio } from '../src/file/read';
import { writeDrawio } from '../src/file/write';
import { plain, type Diagram, type Line, type Shape, type Thing } from '../src/model';
import { diagramFromText } from '../src/written/fromText';
import { thingId, thingIds } from './ids';
import { cells, PAIR } from './samples';

function open(diagram: Diagram) {
  const editor = createEditor(diagram, {
    measure: guessed,
    onChange: () => undefined,
    onDraw: () => undefined,
  });
  const commands = createCommands(editor, {
    screen: () => ({ width: 800, height: 600 }),
    newText: () => 'Text',
    visit: () => undefined,
  });
  const things = (): Thing[] => editor.page().things.filter(({ kind }) => kind !== 'layer');
  const shape = (id: string | undefined): Shape => {
    const found = things().find((thing) => thing.id === id);
    if (found?.kind !== 'shape') throw new Error(`no shape ${String(id)}`);
    return found;
  };
  const line = (id: string | undefined): Line => {
    const found = things().find((thing) => thing.id === id);
    if (found?.kind !== 'line') throw new Error(`no line ${String(id)}`);
    return found;
  };
  const chosen = (): string | undefined => editor.selection()[0];
  return { editor, commands, things, shape, line, chosen };
}

test('a shape takes another form and keeps its place, its text, its lines and its colors', async () => {
  const { editor, commands, shape, things } = open(await readDrawio(cells(PAIR)));
  editor.edit((page) => withLook(page, ['a'], { fill: '#ff0000' }));
  const before = shape('a');
  const count = things().length;
  editor.select(thingIds('a'));
  commands.reform('cylinder');
  expect(shape('a')).toMatchObject({ shape: 'cylinder', box: before.box, text: before.text });
  expect(shape('a').look.fill).toBe('#ff0000');
  expect(things()).toHaveLength(count);
  const again = await readDrawio(writeDrawio(editor.diagram()));
  const back = again.pages[0]?.things.find(({ id }) => id === 'a');
  expect(back).toMatchObject({ shape: 'cylinder', look: { fill: '#ff0000' } });
  editor.undo();
  expect(shape('a')).toEqual(before);
});

test('where the text stands goes with the form, unless it was put elsewhere', () => {
  const { editor, commands, shape, chosen } = open(diagramFromText('flowchart LR\n  a --> b'));
  commands.addToMiddle('rectangle');
  const id = chosen();
  const { textLook } = shape(id);
  commands.reform('person');
  const { valign, beside } = shape(id).textLook;
  expect({ valign, beside }).not.toEqual({ valign: textLook.valign, beside: textLook.beside });
  commands.reform('rectangle');
  expect(shape(id).textLook).toEqual(textLook);
  editor.edit((page) => withTextLook(page, [id ?? ''], { align: 'right' }));
  commands.reform('netServer');
  expect(shape(id).textLook.align).toBe('right');
});

test('a rectangle becomes one with round corners and back, and a task of BPMN has its sign', async () => {
  const { editor, commands, shape } = open(await readDrawio(cells(PAIR)));
  editor.select(thingIds('a', 'b'));
  commands.reform('roundedRectangle');
  expect(shape('b')).toMatchObject({ shape: 'rectangle', look: { rounded: true } });
  commands.reform('bpmnUserTask');
  expect(Object.keys(shape('b').params).length).toBeGreaterThan(0);
  commands.reform('rectangle');
  expect(shape('b')).toMatchObject({ shape: 'rectangle', params: {}, look: { rounded: false } });
});

test('what holds others, texts and lines have no other form', async () => {
  ['text', 'line', 'swimlane', 'stackFrame', 'table', 'umlClass', 'titledTable'].forEach((name) => {
    expect([name, isForm(name)]).toEqual([name, false]);
  });
  ['rectangle', 'cylinder', 'bpmnTask', 'netServer'].forEach((name) => {
    expect([name, isForm(name)]).toEqual([name, true]);
  });
  const { editor, commands, shape, chosen } = open(await readDrawio(cells(PAIR)));
  commands.addToMiddle('swimlane');
  expect(commands.canReform()).toBe(false);
  commands.reform('ellipse');
  expect(shape(chosen()).shape).toBe('swimlane');
  editor.select(thingIds('a'));
  expect(commands.canReform()).toBe(true);
  editor.set({ fixed: true });
  expect(commands.canReform()).toBe(false);
});

test('new shapes and lines look like the ones that were chosen for it, until that is taken back', async () => {
  const { editor, commands, shape, line, chosen, things } = open(await readDrawio(cells(PAIR)));
  editor.edit((page) => withLook(page, ['a', 'l'], { fill: '#ff0000', stroke: '#00ff00' }));
  editor.edit((page) => withTextLook(page, ['a'], { bold: true, align: 'right' }));
  editor.select(thingIds('a', 'l'));
  expect(commands.hasStandard()).toBe(false);
  commands.setStandard();
  commands.addToMiddle('ellipse');
  expect(shape(chosen())).toMatchObject({
    look: { fill: '#ff0000', stroke: '#00ff00' },
    textLook: { bold: true, align: 'center' },
  });
  const known = new Set(things().map(({ id }) => id));
  commands.continue('e');
  const made = things().find(({ id, kind }) => !known.has(id) && kind === 'line');
  expect(line(made?.id).look.stroke).toBe('#00ff00');
  commands.addToMiddle('text');
  expect(shape(chosen()).look.fill).toBeUndefined();
  expect(commands.canSetStandard()).toBe(false);
  editor.open(editor.diagram());
  expect(commands.hasStandard()).toBe(false);
  editor.select(thingIds('a'));
  commands.setStandard();
  commands.clearStandard();
  commands.addToMiddle('ellipse');
  expect(shape(chosen()).look.fill).not.toBe('#ff0000');
  expect(shape(chosen()).box).toMatchObject(sizeOf('ellipse'));
});

test('a picture has only what was asked for, with what lies in it, and is as large as that', () => {
  const diagram = diagramFromText('flowchart LR\n  subgraph s\n    a --> b\n  end\n  b --> c');
  const things = diagram.pages[0]?.things ?? [];
  const idOf = (text: string): string => things.find((one) => plain(one.text) === text)?.id ?? '';
  const drawn = (only?: readonly ThingId[]): string => drawSvg(diagram, { only, measure: guessed });
  const widthOf = (svg: string): number => Number(/width="([\d.]+)"/u.exec(svg)?.[1]);
  const textsIn = (svg: string): string[] =>
    ['s', 'a', 'b', 'c'].filter((text) => svg.includes(`>${text}<`));
  expect(textsIn(drawn())).toEqual(['s', 'a', 'b', 'c']);
  expect(textsIn(drawn([thingId(idOf('s'))]))).toEqual(['s', 'a', 'b']);
  expect(textsIn(drawn([thingId(idOf('c'))]))).toEqual(['c']);
  expect(widthOf(drawn([thingId(idOf('c'))]))).toBeLessThan(widthOf(drawn([thingId(idOf('s'))])));
  expect(textsIn(drawn([]))).toEqual([]);
});

test('a text that does not wrap still does not in another form, after the file is opened again', async () => {
  const source = await readDrawio(cells(PAIR.replaceAll('whiteSpace=wrap;', '')));
  const { editor, commands, shape } = open(source);
  editor.select(thingIds('a'));
  commands.reform('cylinder');
  const again = await readDrawio(writeDrawio(editor.diagram()));
  const back = again.pages[0]?.things.find(({ id }) => id === 'a');
  expect(back).toMatchObject({ shape: 'cylinder', textLook: shape('a').textLook });
});
