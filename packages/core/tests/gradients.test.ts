/** Where a gradient goes in its shape: the places, the drawing, the files, the CSS, and pulling it on the drawing. */
import { afterEach, describe, expect, test } from 'bun:test';

import { setupDom } from '../../../tests/dom';
import type { Pressed } from '../src/canvas/gestures';
import { drawSvg } from '../src/draw/svg';
import { guessed } from '../src/draw/text';
import { blendingAt, blendingKey, blendMarks } from '../src/editor/blending';
import { createCommands } from '../src/editor/commands';
import { createEditor } from '../src/editor/editor';
import { readCommands } from '../src/editor/inspecting';
import { newShape } from '../src/file/fresh';
import { readDiagram, writeDiagram } from '../src/file/open';
import { newDiagram, newPage, type Diagram, type Page, type Shape } from '../src/model';
import { soundPaints, type Paint } from '../src/paint';
import { covering, partAt, stopPlace, wayOf } from '../src/paintPlaces';
import { thingId, thingIds } from './ids';

setupDom();
afterEach(() => {
  document.body.innerHTML = '';
});

const SIZE = { width: 200, height: 100 };
const stops = [
  { at: 0, color: '#ff0000' },
  { at: 1, color: '#0000ff' },
] as const;
const paint = (more: Partial<Paint> & Pick<Paint, 'as'>): Paint => ({ stops, ...more });
function holding(paints: readonly Paint[], more: Partial<Shape> = {}): Diagram {
  const page = newPage('One');
  const made = newShape('rectangle', thingId(page.things[0]?.id ?? ''), {
    x: 100,
    y: 50,
    ...SIZE,
  });
  const shape = { ...made, id: thingId('a'), look: { ...made.look, paints }, ...more };
  return { ...newDiagram(), pages: [{ ...page, things: [...page.things, shape] }] };
}
const paintsIn = (page: Page | undefined): readonly Paint[] | undefined => {
  const shape = page?.things.find(({ id }) => id === 'a');
  return shape?.kind === 'shape' ? shape.look.paints : undefined;
};
const near = ({ x, y }: { x: number; y: number }): number[] => [
  Math.round(x * 10) / 10 + 0,
  Math.round(y * 10) / 10 + 0,
];

describe('the places', () => {
  test('a gradient across goes from edge to edge at its angle', () => {
    const across = wayOf(paint({ as: 'linear', angle: 90 }), SIZE);
    expect([near(across.start), near(across.end)]).toEqual([
      [0, 50],
      [200, 50],
    ]);
    const down = wayOf(paint({ as: 'linear' }), SIZE);
    expect([near(down.start), near(down.end)]).toEqual([
      [100, 0],
      [100, 100],
    ]);
  });
  test('one from the middle goes from there as far as it reaches', () => {
    const { start, end } = wayOf(paint({ as: 'radial', across: 0.25, reach: 0.5 }), SIZE);
    expect([near(start), near(end)]).toEqual([
      [50, 50],
      [100, 50],
    ]);
  });
  test.each([
    paint({ as: 'linear', angle: 30 }),
    paint({ as: 'radial', down: 0.1, reach: 2 }),
    paint({ as: 'conic', angle: 200, across: 0.9 }),
    paint({ as: 'diamond' }),
  ])('the place of a color of $as leads back to where it is on the way', (one) => {
    const way = wayOf(one, SIZE);
    [0.1, 0.5, 0.9].forEach((at) => {
      expect(partAt(one, way, stopPlace(one, way, at))).toBeCloseTo(at);
    });
  });
  test('beside the way it is the nearest place on it, and never beyond an end', () => {
    const one = paint({ as: 'linear', angle: 90 });
    const way = wayOf(one, SIZE);
    expect(partAt(one, way, { x: 50, y: 900 })).toBeCloseTo(0.25);
    expect(partAt(one, way, { x: -50, y: 0 })).toBe(0);
    expect(partAt(one, way, { x: 950, y: 0 })).toBe(1);
  });
  test('the box around a middle that lies elsewhere holds all of the shape', () => {
    const {
      middle,
      half,
      stops: all,
    } = covering(paint({ as: 'radial', across: 0, down: 1, reach: 0.5 }), SIZE);
    expect(middle.x + half.x).toBeGreaterThanOrEqual(SIZE.width);
    expect(middle.y - half.y).toBeLessThanOrEqual(0);
    // The last color is still 50 to the right of the middle
    expect((all[1]?.at ?? 0) * half.x).toBeCloseTo(50);
  });
  test('only a middle that is another one, and near the shape, is kept', () => {
    expect(soundPaints([paint({ as: 'radial', across: 0.5, down: 0.501, reach: 1 })])).toEqual([
      paint({ as: 'radial' }),
    ]);
    expect(soundPaints([paint({ as: 'radial', across: 9, down: -9, reach: 0 })])).toEqual([
      paint({ as: 'radial', across: 2, down: -1, reach: 0.05 }),
    ]);
  });
});

describe('what is made of it', () => {
  test('in the middle it is drawn as before', () => {
    const svg = drawSvg(holding([paint({ as: 'radial' })]));
    expect(svg).toContain('<path d="M0 0h200v100h-200Z" fill="url(#meguri-around');
  });
  test('another middle and another reach are drawn', () => {
    const one = drawSvg(holding([paint({ as: 'radial', across: 0.25, reach: 0.5 })]));
    // Three times as wide as it reaches, so that the last color goes on to the right edge
    expect(one).toContain('M-100 -25h300v150h-300Z');
    expect(one).toContain('offset="0.3333"');
    const gem = drawSvg(holding([paint({ as: 'diamond', across: 0.25 })]));
    expect(gem).toContain('translate(50.25 50.25) scale(-1 -1)');
    const wheel = drawSvg(holding([paint({ as: 'conic', angle: 90, across: 0.25 })]));
    expect(wheel).toContain('rotate(90 50 50)');
  });
  test('files of both kinds keep them', async () => {
    const paints = [
      paint({ as: 'radial', across: 0.25, down: 0.75, reach: 1.5 }),
      paint({ as: 'conic', angle: 45, across: -0.5 }),
    ];
    const files = (['json', 'drawio'] as const).map((form) => writeDiagram(holding(paints), form));
    expect(files[1]).toContain('meguriPaints=radial x0.25 y0.75 r1.5 0:#ff0000 1:#0000ff|');
    const all = await Promise.all(files.map((file) => readDiagram(file)));
    all.forEach(({ pages }) => {
      expect(paintsIn(pages[0])).toEqual(paints);
    });
  });
  test('CSS has words for those from and around the middle', () => {
    const css = (one: Paint): string => {
      const editor = createEditor(holding([one]), {
        measure: guessed,
        onChange: () => undefined,
        onDraw: () => undefined,
      });
      editor.select(thingIds('a'));
      return readCommands(editor).read()?.css ?? '';
    };
    expect(css(paint({ as: 'radial' }))).toContain('radial-gradient(closest-side,');
    expect(css(paint({ as: 'radial', across: 0.25, reach: 0.5 }))).toContain(
      'radial-gradient(25% 25% at 25% 50%,',
    );
    expect(css(paint({ as: 'conic', down: 1 }))).toContain('conic-gradient(from 0deg at 50% 100%,');
    expect(css(paint({ as: 'diamond', down: 1 }))).not.toContain('gradient(');
  });
});

describe('pulling it on the drawing', () => {
  const open = (one: Paint, more: Partial<Shape> = {}) => {
    const editor = createEditor(holding([one], more), {
      measure: guessed,
      onChange: () => undefined,
      onDraw: () => undefined,
    });
    const commands = createCommands(editor, {
      screen: () => ({ width: 800, height: 600 }),
      newText: () => 'Text',
      visit: () => undefined,
    });
    editor.set({ view: { x: 0, y: 0, scale: 1 } });
    editor.select(thingIds('a'));
    commands.blend({ of: 'fill', paint: 0 });
    const now = (): Paint | undefined => paintsIn(editor.page())?.[0];
    /** Takes hold of a handle a little beside its middle, as a hand does, and lets go of it elsewhere. */
    const pull = (name: string, by: readonly [number, number], shift = false): void => {
      const target = document.createElement('i');
      target.dataset['blend'] = name;
      const at = (x: number, y: number): Pressed => ({
        at: { x, y },
        target,
        shift,
        alt: false,
        mod: false,
        touch: false,
      });
      const drag = blendingAt({ editor, guide: () => undefined }, at(203, 102));
      drag?.move(at(203 + by[0], 102 + by[1]));
      drag?.end(at(203 + by[0], 102 + by[1]), true);
    };
    return { editor, commands, now, pull };
  };

  test('the middle goes as far as the pointer', () => {
    const { now, pull, editor } = open(paint({ as: 'radial' }));
    pull('middle', [-50, 25]);
    expect(now()).toMatchObject({ across: 0.25, down: 0.75 });
    editor.undo();
    expect(now()).toEqual(paint({ as: 'radial' }));
  });
  test('the end says how far it reaches', () => {
    const { now, pull } = open(paint({ as: 'radial' }));
    pull('end', [-50, 80]);
    expect(now()?.reach).toBe(0.5);
  });
  test('the end of one across turns it, with Shift in steps', () => {
    // It ends at the lower edge, 50 below the middle
    const { now, pull } = open(paint({ as: 'linear' }));
    pull('end', [50, 0]);
    expect(now()?.angle).toBe(135);
    const other = open(paint({ as: 'linear' }));
    other.pull('end', [45, 0], true);
    expect(other.now()?.angle).toBe(135);
  });
  test('a color goes along the way', () => {
    const { now, pull } = open(paint({ as: 'linear', angle: 90 }));
    pull('1', [-50, 7]);
    expect(now()?.stops).toEqual([
      { at: 0, color: '#ff0000' },
      { at: 0.75, color: '#0000ff' },
    ]);
  });
  test('in a turned shape it goes with the pointer too', () => {
    const { now, pull } = open(paint({ as: 'radial' }), { rotation: 90 });
    // Down on the screen is to the right in the shape
    pull('middle', [0, 50]);
    expect(now()).toMatchObject({ across: 0.75 });
    expect(now()?.down).toBeUndefined();
  });
  test('there is a handle for each color, for the end, and for a middle that can be moved', () => {
    const names = (one: Paint): unknown[] => {
      const blended = open(one).commands.blended();
      if (blended === undefined) throw new Error('nothing to pull');
      return blendMarks(blended, { x: 0, y: 0, scale: 1 }, false).flatMap(
        ({ attrs }) => attrs['data-blend'] ?? [],
      );
    };
    expect(names(paint({ as: 'linear' }))).toEqual(['0', '1', 'end']);
    expect(names(paint({ as: 'conic' }))).toEqual(['0', '1', 'middle', 'end']);
  });
  test('Escape is done with it, and so is choosing nothing', () => {
    const { editor, commands } = open(paint({ as: 'linear' }));
    expect(blendingKey(editor, new KeyboardEvent('keydown', { key: 'a' }))).toBe(false);
    expect(commands.blended()).toMatchObject({ of: 'fill', index: 0 });
    expect(blendingKey(editor, new KeyboardEvent('keydown', { key: 'Escape' }))).toBe(true);
    expect(commands.blended()).toBeUndefined();
    commands.blend({ of: 'fill', paint: 0 });
    editor.select([]);
    expect(commands.blended()).toBeUndefined();
  });
  test('a pattern, a paint that is gone, and a drawing to look at have none', () => {
    const { editor, commands } = open(paint({ as: 'dots' }));
    expect(commands.blended()).toBeUndefined();
    commands.blend({ of: 'fill', paint: 4 });
    expect(commands.blended()).toBeUndefined();
    const other = open(paint({ as: 'linear' }));
    other.editor.set({ fixed: true });
    expect(other.commands.blended()).toBeUndefined();
    editor.undo();
  });
});
