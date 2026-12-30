/** Things made larger with all that is in them and on them. */
import { describe, expect, test } from 'bun:test';

import { constantFrom, double, property, assert } from 'fast-check';

import { drawSvg } from '../src/draw/svg';
import { guessed } from '../src/draw/text';
import { createCommands } from '../src/editor/commands';
import { createEditor } from '../src/editor/editor';
import { newShape } from '../src/file/fresh';
import { readDrawio } from '../src/file/read';
import {
  newDiagram,
  newPage,
  richOf,
  type Diagram,
  type Line,
  type Page,
  type Shape,
} from '../src/model';
import { FORMS } from '../src/shapes/forms';
import { thingId, thingIds } from './ids';
import { cells, fileOf, PAIR, vertex } from './samples';

function editing(diagram: Diagram) {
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
  const shape = (id: string): Shape => {
    const found = editor.page().things.find((one) => one.id === id);
    if (found?.kind !== 'shape') throw new Error(`no shape ${id}`);
    return found;
  };
  const line = (id: string): Line => {
    const found = editor.page().things.find((one) => one.id === id);
    if (found?.kind !== 'line') throw new Error(`no line ${id}`);
    return found;
  };
  return { editor, commands, shape, line };
}
const read = async (inside: string) => editing(await readDrawio(fileOf(cells(inside))));

/** One shape on a page, with an own look. */
function pageWith(form: string, change: (shape: Shape) => Shape = (shape) => shape): Diagram {
  const page = newPage('Page');
  const shape = newShape(form, thingId(page.things[0]?.id ?? ''), {
    x: 0,
    y: 0,
    width: 160,
    height: 120,
  });
  const things = [
    ...page.things,
    change({ ...shape, id: thingId('s'), text: richOf('Hello you there') }),
  ];
  return { ...newDiagram(), pages: [{ ...page, things }] };
}
/** All lengths in the picture, but for the paper. */
const lengths = (page: Page): number[] => {
  const picture = drawSvg({ ...newDiagram(), pages: [page] }, { measure: guessed })
    .replace(/^<svg[^>]*>/u, '')
    .replace(/<rect [^>]*>/u, '')
    .replaceAll(/rotate\([^)]*\)/gu, '');
  return [
    ...picture.matchAll(
      / (?:x|y|width|height|rx|ry|cx|cy|r|d|stroke-width|stroke-dasharray|font-size|transform)="(?<value>[^"]*)"/gu,
    ),
  ].flatMap(({ groups }) => (groups?.['value'] ?? '').match(/-?[\d.]+/gu)?.map(Number) ?? []);
};
/** The lengths that are not so many times as long afterwards. */
function wrong(diagram: Diagram, by: number): number[] {
  const { editor, commands } = editing(diagram);
  const before = lengths(editor.page());
  editor.select(thingIds('s'));
  commands.scaleBy(by);
  const after = lengths(editor.page());
  expect(after).toHaveLength(before.length);
  // What is written in hundredths can be off by as much, and once more after it was multiplied
  return before.filter((length, i) => Math.abs(length * by - (after[i] ?? 0)) > 0.02 * (1 + by));
}

describe('every form', () => {
  /** Small signs in them have one size, however large the form is. */
  const FIXED = new Set(['doubleEllipse', 'umlFrame', 'umlLifeline']);
  const forms = Object.keys(FORMS).filter((form) => !FIXED.has(form));

  test('is drawn just the same, twice as large', () => {
    expect(forms.length).toBeGreaterThan(90);
    expect(forms.filter((form) => wrong(pageWith(form), 2).length > 0)).toEqual([]);
  });
  test('also with round corners, a dashed line and a text in two sizes', () => {
    const changed = (shape: Shape): Shape => ({
      ...shape,
      text: [{ text: 'Large ', size: 20 }, { text: 'and small' }],
      look: { ...shape.look, rounded: true, strokeWidth: 3, dash: [3, 3] },
      textLook: {
        ...shape.textLook,
        letterSpacing: 2,
        inset: { top: 4, right: 6, bottom: 8, left: 10 },
      },
    });
    expect(forms.filter((form) => wrong(pageWith(form, changed), 2).length > 0)).toEqual([]);
  });
  test('and with any factor', () => {
    void assert(
      property(constantFrom(...forms), double({ min: 0.5, max: 5, noNaN: true }), (form, by) => {
        expect(wrong(pageWith(form), by)).toEqual([]);
      }),
      { numRuns: 60 },
    );
  });
});

describe('all that a shape has', () => {
  test('its border, shadows, patterns, corners and hand-drawn lines', () => {
    const { editor, commands, shape } = editing(
      pageWith('rectangle', (one) => ({
        ...one,
        params: { absoluteArcSize: 1, arcSize: 12, meguriRadiusTopLeft: 5, perimeterSpacing: 3 },
        look: {
          ...one.look,
          rounded: true,
          strokeWidth: 2,
          dash: [4, 2],
          dashStays: true,
          border: { place: 'inside', sides: { top: 1, right: 2, bottom: 3, left: 4 } },
          shadow: true,
          shade: { color: '#000000', opacity: 0.5, x: 1, y: 2, blur: 3 },
          effects: [
            { as: 'inner', color: '#000000', opacity: 0.5, x: 1, y: 2, blur: 3, spread: 4 },
          ],
          paints: [
            { as: 'dots', stops: [{ at: 0, color: '#ff0000' }], gap: 10, size: 2, angle: 45 },
          ],
          sketch: { fill: 'hachure', gap: 6, weight: 1, angle: 30, jiggle: 2 },
        },
      })),
    );
    editor.select(thingIds('s'));
    commands.scaleBy(3);
    const { look, params } = shape('s');
    expect(params).toMatchObject({
      absoluteArcSize: 1,
      arcSize: 36,
      meguriRadiusTopLeft: 15,
      perimeterSpacing: 9,
    });
    expect(look).toMatchObject({
      strokeWidth: 6,
      dash: [12, 6],
      border: { place: 'inside', sides: { top: 3, right: 6, bottom: 9, left: 12 } },
      shade: { opacity: 0.5, x: 3, y: 6, blur: 9 },
      effects: [{ opacity: 0.5, x: 3, y: 6, blur: 9, spread: 12 }],
      paints: [{ gap: 30, size: 6, angle: 45 }],
      sketch: { gap: 18, weight: 3, angle: 30, jiggle: 2 },
    });
  });
  test('the room in a stack, its limits and the guides of a frame', () => {
    const { editor, commands, shape } = editing(
      pageWith('rectangle', (one) => ({
        ...one,
        container: true,
        stack: {
          way: 'row',
          gap: 8,
          lineGap: 4,
          padding: { top: 1, right: 2, bottom: 3, left: 4 },
          align: 'start',
          along: 'start',
        },
        sizing: { leastWidth: 50, mostWidth: 500 },
        columns: { count: 4, gap: 16, margin: 10 },
        rows: { count: 2, gap: 6, margin: 5 },
        squares: 8,
      })),
    );
    editor.select(thingIds('s'));
    commands.scaleBy(0.5);
    expect(shape('s')).toMatchObject({
      stack: { gap: 4, lineGap: 2, padding: { top: 0.5, right: 1, bottom: 1.5, left: 2 } },
      sizing: { leastWidth: 25, mostWidth: 250 },
      columns: { count: 4, gap: 8, margin: 5 },
      rows: { count: 2, gap: 3, margin: 2.5 },
      squares: 4,
    });
  });
  test('a title that nobody gave a height is as much higher, too', async () => {
    const { editor, commands, shape } = await read(
      vertex('lane', 'Title', 'swimlane;', 'x="0" y="0" width="200" height="100"'),
    );
    editor.select(thingIds('lane'));
    commands.scaleBy(2);
    expect(shape('lane').params['startSize']).toBe(46);
  });
});

describe('what lies in it, and beside it', () => {
  const at = (id: string, place: string, parent: string, style = ''): string =>
    vertex(id, id, style, place).replace('parent="1"', `parent="${parent}"`);
  const inside = [
    at('frame', 'x="100" y="50" width="200" height="100"', '1', 'swimlane;'),
    at('group', 'x="20" y="30" width="100" height="50"', 'frame', 'group'),
    at('deep', 'x="10" y="5" width="40" height="20"', 'group', 'fontSize=10;strokeWidth=2;'),
    at('turned', 'x="130" y="40" width="40" height="20"', 'frame', 'rotation=30;'),
    `<mxCell id="l" value="goes" style="endSize=8;strokeWidth=2;fontSize=11;" edge="1" parent="frame"><mxGeometry relative="1" as="geometry"><mxPoint x="10" y="90" as="sourcePoint"/><mxPoint x="190" y="90" as="targetPoint"/><Array as="points"><mxPoint x="100" y="70"/></Array></mxGeometry></mxCell>`,
    at('apart', 'x="400" y="50" width="40" height="20"', '1', 'fontSize=10;'),
  ].join('');

  test('all in a container, also in a group in it', async () => {
    const { editor, commands, shape, line } = await read(inside);
    editor.select(thingIds('frame'));
    commands.scaleBy(2);
    expect(shape('frame').box).toEqual({ x: 100, y: 50, width: 400, height: 200 });
    expect(shape('group').box).toEqual({ x: 40, y: 60, width: 200, height: 100 });
    expect(shape('deep')).toMatchObject({
      box: { x: 20, y: 10, width: 80, height: 40 },
      look: { strokeWidth: 4 },
      textLook: { size: 20 },
    });
    expect(shape('turned')).toMatchObject({ rotation: 30, box: { width: 80, height: 40 } });
    expect(line('l')).toMatchObject({
      from: { point: { x: 20, y: 180 } },
      to: { point: { x: 380, y: 180 } },
      via: [{ x: 200, y: 140 }],
      end: { size: 16 },
      look: { strokeWidth: 4 },
      textLook: { size: 22 },
    });
    expect(shape('apart').textLook.size).toBe(10);
  });
  test('several stay as far apart as they are larger, and the upper left corner stays', async () => {
    const { editor, commands, shape } = await read(inside);
    editor.select(thingIds('frame', 'deep', 'apart'));
    commands.scaleBy(2);
    expect(shape('frame').box).toEqual({ x: 100, y: 50, width: 400, height: 200 });
    // It was chosen beside what it lies in, and grows only once
    expect(shape('deep').box.width).toBe(80);
    expect(shape('apart').box).toEqual({ x: 700, y: 50, width: 80, height: 40 });
  });
  test('a line on its own grows from where it is', async () => {
    const { editor, commands, line } = await read(inside);
    editor.select(thingIds('l'));
    const before = editor.bounds(thingIds('l'));
    commands.scaleBy(2);
    const { from, to, via } = line('l');
    expect([to.point?.x, from.point?.x].map(Number).reduce((a, b) => a - b)).toBe(360);
    expect(Number(from.point?.y) - Number(via[0]?.y)).toBe(40);
    expect(editor.bounds(thingIds('l'))?.x).toBeCloseTo(before?.x ?? 0, 0);
  });
  test('back again it is as it was, and each is one step to go back', async () => {
    const { editor, commands } = await read(inside);
    const before = editor.page();
    editor.select(thingIds('frame'));
    commands.scaleBy(4);
    editor.undo();
    expect(editor.page()).toBe(before);
    commands.scaleBy(4);
    commands.scaleBy(0.25);
    const now = editor.page().things.flatMap((one) => (one.kind === 'shape' ? [one.box] : []));
    expect(now).toEqual(before.things.flatMap((one) => (one.kind === 'shape' ? [one.box] : [])));
  });
  test('nothing happens by a number that is none, by none at all, and to nothing', async () => {
    const { editor, commands } = await read(PAIR);
    const before = editor.page();
    commands.scaleBy(2);
    editor.select(thingIds('a'));
    [1, 0, -2, Number.NaN, Infinity, 1e6].forEach((by) => {
      commands.scaleBy(by);
    });
    expect(editor.page()).toBe(before);
  });
});
