/** Stacks with columns, shapes that take no part in a stack, and texts on one line. */
import { describe, expect, test } from 'bun:test';

import { guessed } from '../src/draw/text';
import { firstBase } from '../src/draw/textMarks';
import { cssOfShape } from '../src/editor/css';
import { moved, patched } from '../src/editor/edits';
import { STACK } from '../src/editor/newShapes';
import { sizingsFor, withGrid, withFloats, withSizing } from '../src/editor/stacks';
import { readDiagram, writeDiagram } from '../src/file/open';
import type { Page, Shape } from '../src/model';
import { familyOf } from '../src/shapes/place';
import type { Stack } from '../src/stack';
import { NO_STYLES } from '../src/style';
import { thingId, thingIds } from './ids';
import { at, drawing, editing, frame, get, HUG, laid, made } from './stackSamples';

const NONE = { top: 0, right: 0, bottom: 0, left: 0 };
/** A frame of 320 × 200 with three columns of 100 and gaps of 10. */
const grid = (change: Partial<Stack> = {}, more: Partial<Shape> = {}): Shape =>
  frame({
    box: { x: 0, y: 0, width: 320, height: 200 },
    stack: {
      ...STACK,
      way: 'row',
      gap: 10,
      padding: NONE,
      align: 'start',
      along: 'start',
      columns: 3,
      ...change,
    },
    ...more,
  });
const FILL = { width: 'fill' } as const;
const five = (change: Partial<Shape> = {}): Shape[] =>
  ['a', 'b', 'c', 'd', 'e'].map((id) => made(thingId(id), [40, 20], change));

describe('a grid', () => {
  test('puts so many in each line, in columns that are equally wide', () => {
    expect(at(laid([grid(), ...five()]), 'a', 'b', 'c', 'd', 'e')).toEqual([
      [0, 0, 40, 20],
      [110, 0, 40, 20],
      [220, 0, 40, 20],
      [0, 30, 40, 20],
      [110, 30, 40, 20],
    ]);
  });
  test('its lines can have another gap, and what is in a column stands in its middle or at its end', () => {
    const page = (along: Stack['along']): Page => laid([grid({ along, lineGap: 4 }), ...five()]);
    expect(at(page('center'), 'a', 'e')).toEqual([
      [30, 0, 40, 20],
      [140, 24, 40, 20],
    ]);
    expect(at(page('end'), 'b')).toEqual([[170, 0, 40, 20]]);
  });
  test('what fills it is as wide as its column, within its limits', () => {
    const [a, b, ...rest] = five({ sizing: FILL });
    if (a === undefined || b === undefined) throw new Error('no shapes');
    const page = laid([grid(), a, { ...b, sizing: { ...FILL, mostWidth: 60 } }, ...rest]);
    expect(at(page, 'a', 'b', 'c')).toEqual([
      [0, 0, 100, 20],
      [110, 0, 60, 20],
      [220, 0, 100, 20],
    ]);
  });
  test('one that goes over two columns has the gap between them too, or goes on below', () => {
    const things = five({ sizing: FILL }).map((shape, i) =>
      i === 0 || i === 2 ? Object.assign(shape, { span: 2 }) : shape,
    );
    expect(at(laid([grid(), ...things]), 'a', 'b', 'c', 'd')).toEqual([
      [0, 0, 210, 20],
      [220, 0, 100, 20],
      [0, 30, 210, 20],
      [220, 30, 100, 20],
    ]);
    const wide = five({ sizing: FILL, span: 9 });
    expect(at(laid([grid(), ...wide]), 'a')).toEqual([[0, 0, 320, 20]]);
  });
  test('as large as its content, all columns are as wide as the widest needs', () => {
    const things = [
      made(thingId('a'), [40, 20]),
      made(thingId('b'), [90, 30]),
      made(thingId('c'), [130, 10], { span: 2 }),
    ];
    const page = laid([grid({}, { sizing: HUG }), ...things]);
    // 90 for each column, and the third one is below
    expect(at(page, 'frame', 'b', 'c')).toEqual([
      [0, 0, 290, 50],
      [100, 0, 90, 30],
      [0, 40, 130, 10],
    ]);
  });
  test('is made of any frame, and gives it back', () => {
    const page = drawing([grid({ columns: undefined, way: 'column' }), ...five()]).pages[0];
    if (page === undefined) throw new Error('no page');
    const gridded = withGrid(page, ['frame'], 4);
    expect(get(gridded, 'frame').stack).toMatchObject({ way: 'row', columns: 4 });
    expect(get(withGrid(gridded, ['frame'], 1e6), 'frame').stack?.columns).toBe(48);
    expect(get(withGrid(gridded, ['frame'], undefined), 'frame').stack?.columns).toBeUndefined();
  });
});

describe('one that floats', () => {
  test('stays where it was put, and the others go on without it', () => {
    const [a, b, c] = five();
    if (a === undefined || b === undefined || c === undefined) throw new Error('no shapes');
    const badge = { ...b, floats: true, box: { x: 250, y: -10, width: 20, height: 20 } };
    const page = laid([grid({ columns: undefined }), a, badge, c]);
    expect(at(page, 'a', 'b', 'c')).toEqual([
      [0, 0, 40, 20],
      [250, -10, 20, 20],
      [50, 0, 40, 20],
    ]);
  });
  test('does not make its frame larger, and holds to its sides', () => {
    const badge = made(thingId('b'), [20, 20], {
      floats: true,
      box: { x: 300, y: 0, width: 20, height: 20 },
      anchors: { x: 'end' },
    });
    const editor = editing([grid({}, { sizing: HUG }), made(thingId('a'), [100, 20]), badge]);
    editor.edit((page) => patched(page, ['a'], (thing) => ({ ...thing, tooltip: 'x' })));
    expect(at(editor.page(), 'frame')).toEqual([[0, 0, 320, 20]]);
    // Each of the three columns gets 50 more
    editor.edit((page) =>
      patched(page, ['a'], (thing) =>
        thing.kind === 'shape' ? { ...thing, box: { ...thing.box, width: 150 } } : thing,
      ),
    );
    expect(at(editor.page(), 'frame', 'b')).toEqual([
      [0, 0, 470, 20],
      [450, 0, 20, 20],
    ]);
  });
  test('cannot fill the frame, and comes back into its order', () => {
    const editor = editing([grid({ columns: undefined }), ...five({ sizing: FILL })]);
    editor.edit((page) => withFloats(page, ['b'], true));
    const floating = get(editor.page(), 'b');
    expect(floating).toMatchObject({ floats: true, sizing: undefined });
    expect(sizingsFor(familyOf(editor.page().things), floating).fill).toBe(false);
    editor.edit((page) => moved(page, thingIds('b'), { x: 7, y: 9 }));
    const { x, y } = get(editor.page(), 'b').box;
    expect([x, y]).toEqual([floating.box.x + 7, floating.box.y + 9]);
    editor.edit((page) => withFloats(page, ['b'], false));
    const xs = ['a', 'b', 'c'].map((id) => get(editor.page(), id).box.x);
    expect(xs).toEqual(xs.toSorted((one, other) => one - other));
    expect(get(editor.page(), 'b').floats).toBeUndefined();
  });
  test('a side that fills the frame up and down does so in a grid too', () => {
    const editor = editing([grid(), ...five()]);
    editor.edit((page) => withSizing(page, ['a'], 'height', 'fill'));
    expect(at(editor.page(), 'a')).toEqual([[0, 0, 40, 20]]);
    const tall = [
      grid(),
      made(thingId('a'), [40, 5], { sizing: { height: 'fill' } }),
      made(thingId('b'), [40, 70]),
    ];
    expect(at(laid(tall), 'a')[0]?.[3]).toBe(200);
  });
});

describe('texts on one line', () => {
  const texted = (id: string, size: number, height: number): Shape => {
    const shape = made(thingId(id), [90, height], { text: [{ text: 'Word' }] });
    return { ...shape, textLook: { ...shape.textLook, size } };
  };
  const baseIn = (page: Page, id: string): number => {
    const { text, textLook, box } = get(page, id);
    return box.y + firstBase(text, textLook, { ...box, x: 0, y: 0 }, guessed);
  };
  test('of other sizes, in boxes of other heights', () => {
    const things = [texted('a', 12, 30), texted('b', 40, 60), texted('c', 20, 90)];
    const page = laid([
      grid({ align: 'baseline', columns: undefined }, { sizing: HUG }),
      ...things,
    ]);
    const [a, b, c] = ['a', 'b', 'c'].map((id) => baseIn(page, id));
    expect(b).toBeCloseTo(a ?? 0);
    expect(c).toBeCloseTo(a ?? 0);
    // Nothing reaches over the frame
    const boxes = ['a', 'b', 'c'].map((id) => get(page, id).box);
    expect(Math.min(...boxes.map(({ y }) => y))).toBeCloseTo(0);
    expect(Math.max(...boxes.map(({ y, height }) => y + height))).toBeCloseTo(
      get(page, 'frame').box.height,
    );
  });
  test('one without a text stands on that line', () => {
    const page = laid([
      grid({ align: 'baseline', columns: undefined }),
      texted('a', 30, 80),
      made(thingId('b'), [10, 10]),
    ]);
    const { y, height } = get(page, 'b').box;
    expect(y + height).toBeCloseTo(baseIn(page, 'a'));
  });
  test('below each other it is the same as the start', () => {
    const page = laid([grid({ align: 'baseline', way: 'column', columns: undefined }), ...five()]);
    expect(at(page, 'a', 'b')).toEqual([
      [0, 0, 40, 20],
      [0, 30, 40, 20],
    ]);
  });
});

test('files keep all of it, and the CSS says it', async () => {
  const page = laid([
    grid({ align: 'baseline', lineGap: 4 }),
    made(thingId('a'), [40, 20], { sizing: FILL, span: 2 }),
    made(thingId('b'), [40, 20], { floats: true }),
  ]);
  const diagram = { ...drawing([]), pages: [page] };
  const files = [writeDiagram(diagram, 'drawio'), writeDiagram(diagram, 'json')];
  const read = await Promise.all(files.map((file) => readDiagram(file)));
  read.forEach(({ pages: [again] }) => {
    if (again === undefined) throw new Error('no page');
    expect(get(again, 'frame').stack).toMatchObject({ align: 'baseline', columns: 3, lineGap: 4 });
    // How it arranges what is in it is not where its own text goes
    expect(get(again, 'frame').textLook.along).toBeUndefined();
    expect(get(again, 'a').span).toBe(2);
    expect(get(again, 'b').floats).toBe(true);
  });
  const family = familyOf(page.things);
  const cssOf = (id: string): string => {
    const shape = get(page, id);
    return cssOfShape({ shape, box: shape.box, rotation: 0 }, { family, styles: NO_STYLES });
  };
  expect(cssOf('frame')).toContain(
    'display: grid;\ngrid-template-columns: repeat(3, minmax(0, 1fr));',
  );
  expect(cssOf('frame')).toContain('align-items: baseline;');
  expect(cssOf('frame')).toContain('gap: 4px 10px;');
  expect(cssOf('a')).toContain('grid-column: span 2;');
  expect(cssOf('a')).toContain('justify-self: stretch;');
  expect(cssOf('b')).toContain('position: absolute;');
});
test('numbers that make no sense are refused or left out', async () => {
  const read = async (style: string): Promise<Shape> => {
    const file = `<mxfile><diagram id="p"><mxGraphModel><root><mxCell id="0"/><mxCell id="1" parent="0"/><mxCell id="s" style="${style}" vertex="1" parent="1"><mxGeometry width="10" height="10" as="geometry"/></mxCell></root></mxGraphModel></diagram></mxfile>`;
    const { pages } = await readDiagram(file);
    if (pages[0] === undefined) throw new Error('no page');
    return get(pages[0], 's');
  };
  const [wrong, many, less] = await Promise.all([
    read('meguriStack=row;meguriStackColumns=nine;'),
    read('meguriStack=row;meguriStackColumns=900;'),
    read('meguriSpan=-3;'),
  ]);
  expect(wrong.stack?.columns).toBeUndefined();
  expect(many.stack?.columns).toBe(48);
  expect(less.span).toBeUndefined();
});
