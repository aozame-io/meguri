/** Pulling the widths and the gradient of a line between shapes on the drawing, and of the line around a shape. */
import { expect, test } from 'bun:test';

import { setupDom } from '../../../tests/dom';
import type { Border } from '../src/border';
import type { Pressed } from '../src/canvas/gestures';
import { guessed } from '../src/draw/text';
import { blendingAt, blendMarks } from '../src/editor/blending';
import { createCommands } from '../src/editor/commands';
import { createEditor } from '../src/editor/editor';
import { newLine } from '../src/file/fresh';
import { endOn, type Line, type Shape } from '../src/model';
import { thingId, thingIds } from './ids';
import { pageOf, shape } from './playSamples';

setupDom();

const VIEW = { x: 0, y: 0, scale: 1 };
const WIDTHS: Border['widths'] = [
  [0, 1],
  [0.5, 0.5],
  [1, 0],
];
const PAINTS: Border['paints'] = [
  {
    as: 'linear',
    angle: 90,
    stops: [
      { at: 0, color: '#ff0000' },
      { at: 1, color: '#0000ff' },
    ],
  },
];
/** From 100 to 300, on the height 50, without a sign at its end. */
const way = (border: Border, more: Partial<Line> = {}): Line => {
  const line = newLine(
    shape(thingId('b'), 0).parent ?? thingId('layer'),
    endOn({ x: 100, y: 50 }),
    endOn({ x: 300, y: 50 }),
    'straight',
  );
  return {
    ...line,
    id: thingId('a'),
    end: { ...line.end, head: 'none' },
    look: { ...line.look, strokeWidth: 20, border },
    ...more,
  };
};
const boxed = (border: Border): Shape => {
  const base = shape(thingId('a'), 0, { box: { x: 0, y: 0, width: 100, height: 100 } });
  return { ...base, look: { ...base.look, strokeWidth: 20, border } };
};
const open = (thing: Line | Shape) => {
  const editor = createEditor(
    { pages: [pageOf(thing)], kept: undefined },
    { measure: guessed, onChange: () => undefined, onDraw: () => undefined },
  );
  const commands = createCommands(editor, {
    screen: () => ({ width: 800, height: 600 }),
    newText: () => 'Text',
    visit: () => undefined,
  });
  editor.set({ view: VIEW });
  editor.select(thingIds('a'));
  const pull = (name: string, x: number, y: number): void => {
    const target = document.createElement('i');
    target.dataset['blend'] = name;
    const at = (to: { x: number; y: number }): Pressed => ({
      at: to,
      target,
      shift: false,
      alt: false,
      mod: false,
      touch: false,
    });
    const drag = blendingAt({ editor, guide: () => undefined }, at({ x: 0, y: 0 }));
    drag?.move(at({ x, y }));
    drag?.end(at({ x, y }), true);
  };
  const border = () => {
    const [now] = editor.chosen();
    return now === undefined || now.kind === 'layer' ? undefined : now.look.border;
  };
  const spots = () => {
    const now = commands.blended();
    return Object.fromEntries<number[]>(
      (now === undefined ? [] : blendMarks(now, VIEW, false)).flatMap((one) =>
        one.children.flatMap((child) =>
          typeof child !== 'string' && child.tag === 'circle'
            ? [
                [
                  String(one.attrs['data-blend']),
                  [Math.round(Number(child.attrs['cx'])), Math.round(Number(child.attrs['cy']))],
                ],
              ]
            : [],
        ),
      ),
    );
  };
  return { editor, commands, pull, border, spots };
};

test('the widths of a line between shapes have their handles on it, and are pulled there', () => {
  const { editor, commands, pull, border, spots } = open(way({ widths: WIDTHS }));
  commands.blend({ of: 'widths' });
  expect(spots()).toMatchObject({
    'place 0': [100, 50],
    'place 1': [200, 50],
    'width 1': [200, 31],
  });
  pull('width 1', 0, -5);
  expect(border()?.widths?.[1]).toEqual([0.5, 0.75]);
  pull('place 1', 40, 0);
  expect(border()?.widths?.[1]).toEqual([0.7, 0.75]);
  editor.undo();
  editor.undo();
  expect(border()?.widths).toEqual(WIDTHS);
});

test('a gradient goes from one end of the line to the other, and its colors are pulled along it', () => {
  const { commands, pull, border, spots } = open(way({ paints: PAINTS }));
  commands.blend({ of: 'line', paint: 0 });
  expect(spots()).toMatchObject({ '0': [100, 66], '1': [300, 66], end: [300, 50] });
  pull('0', 50, 0);
  expect(border()?.paints?.[0]?.stops[0]?.at).toBe(0.25);
  pull('end', -100, 40);
  expect(border()?.paints?.[0]?.angle).toBe(180);
});

test('the gradient of the line around a shape goes through all of the line', () => {
  const { editor, commands, pull, spots } = open(boxed({ paints: PAINTS }));
  commands.blend({ of: 'line', paint: 0 });
  expect(spots()).toMatchObject({ '0': [-10, 66], end: [110, 50] });
  pull('1', -60, 0);
  const [now] = editor.chosen();
  expect(now?.kind === 'shape' ? now.look.paints : undefined).toBeUndefined();
  expect(now?.kind === 'shape' ? now.look.border?.paints?.[0]?.stops[1]?.at : 0).toBe(0.5);
});

test('a line that is a form of its own, and one that is locked, have nothing to pull', () => {
  const pipe = open(way({ widths: WIDTHS }, { body: { as: 'pipe', width: 10 } }));
  pipe.commands.blend({ of: 'widths' });
  expect(pipe.commands.blended()).toBeUndefined();
  const locked = open(way({ widths: WIDTHS }, { locked: true }));
  locked.commands.blend({ of: 'widths' });
  expect(locked.commands.blended()).toBeUndefined();
});
