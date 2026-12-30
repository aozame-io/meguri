/** Letters that become a form: tracing what covers the dots, and what becomes of the shape. */
import { describe, expect, test } from 'bun:test';

import type { Inking } from '../src/draw/inked';
import { guessed } from '../src/draw/text';
import { createCommands } from '../src/editor/commands';
import { createEditor } from '../src/editor/editor';
import { readDrawio } from '../src/file/read';
import { plain, type Shape } from '../src/model';
import { boundsOfWay, type Way } from '../src/shapes/knots';
import { ringsOfWay } from '../src/shapes/parting';
import { ringsAround, tracedWay, type Cover } from '../src/shapes/tracing';
import { thingId, thingIds } from './ids';
import { cells, fileOf, vertex } from './samples';

/** Dots covered as `covers` says of 16 places in each, as a browser smooths its letters. */
function cover(width: number, height: number, covers: (x: number, y: number) => boolean): Cover {
  const parts = [0.125, 0.375, 0.625, 0.875];
  const dots = Array.from({ length: width * height }, (_, i) => {
    const [x, y] = [i % width, Math.floor(i / width)];
    const hits = parts.flatMap((down) => parts.filter((right) => covers(x + right, y + down)));
    return (hits.length / 16) * 255;
  });
  return { dots, width, height };
}
const disc = (x: number, y: number, r: number) => (a: number, b: number) =>
  Math.hypot(a - x, b - y) < r;
const box = (x: number, y: number, w: number, h: number) => (a: number, b: number) =>
  a > x && a < x + w && b > y && b < y + h;
const ringsIn = (way: Way | undefined) => (way === undefined ? [] : ringsOfWay(way));

describe('what covers the dots', () => {
  test('nothing makes no form', () => {
    expect(tracedWay(cover(20, 20, () => false))).toBeUndefined();
    expect(ringsAround({ dots: [], width: 0, height: 0 })).toEqual([]);
  });

  test('a box becomes few points with its corners where they were', () => {
    const way = tracedWay(cover(80, 60, box(10, 12, 50, 30)));
    const [ring] = ringsIn(way);
    expect(ring?.knots.length).toBeLessThanOrEqual(8);
    const bounds = boundsOfWay(way ?? { knots: [], closed: true });
    expect(Math.abs(bounds.x - 10)).toBeLessThan(0.6);
    expect(Math.abs(bounds.y - 12)).toBeLessThan(0.6);
    expect(Math.abs(bounds.width - 50)).toBeLessThan(1.2);
    expect(Math.abs(bounds.height - 30)).toBeLessThan(1.2);
  });

  test('a disc becomes curves, and its hole goes the other way around', () => {
    const [outer, inner] = [disc(50, 50, 40), disc(50, 50, 20)];
    const covered = cover(100, 100, (x, y) => outer(x, y) && !inner(x, y));
    const areas = ringsAround(covered).map((ring) =>
      ring.reduce((sum, { x, y }, i) => {
        const last = ring.at(i - 1) ?? { x, y };
        return sum + (last.x * y - x * last.y) / 2;
      }, 0),
    );
    expect(areas).toHaveLength(2);
    expect(Math.sign(areas[0] ?? 0)).toBe(-Math.sign(areas[1] ?? 0));
    expect(Math.abs(Math.abs(areas[0] ?? 0) - Math.PI * 1600)).toBeLessThan(30);
    const rings = ringsIn(tracedWay(covered));
    expect(rings).toHaveLength(2);
    rings.forEach(({ knots }) => expect(knots.length).toBeLessThan(14));
  });

  test('what touches the edge of the picture is closed there', () => {
    const [ring] = ringsAround(cover(10, 10, () => true));
    expect(ring).toHaveLength(40);
  });

  test('two that touch at a corner, however they are covered, leave no open end', () => {
    const dots = [255, 0, 0, 255];
    expect(ringsAround({ dots, width: 2, height: 2 })).toHaveLength(2);
    const joined = [255, 120, 120, 255];
    expect(ringsAround({ dots: joined, width: 2, height: 2 })).toHaveLength(1);
  });

  test('a speck is left out', () => {
    expect(
      ringsIn(
        tracedWay(cover(40, 40, (x, y) => box(5, 5, 20, 20)(x, y) || box(35, 35, 1, 1)(x, y))),
      ),
    ).toHaveLength(1);
  });
});

const PLACE = 'x="100" y="100" width="200" height="100"';
/** Stands for the browser: one block in the middle of the picture, half as large. */
const block: Inking = (_, scale) => {
  const [width, height] = [Math.ceil(60 * scale), Math.ceil(40 * scale)];
  return Promise.resolve(cover(width, height, box(width / 4, height / 4, width / 2, height / 2)));
};
async function editing(style: string, text = 'Hello there', isFixed = false) {
  const editor = createEditor(await readDrawio(fileOf(cells(vertex('a', text, style, PLACE)))), {
    measure: guessed,
    onChange: () => undefined,
    onDraw: () => undefined,
  });
  if (isFixed) editor.set({ fixed: true });
  const commands = createCommands(editor, {
    screen: () => ({ width: 800, height: 600 }),
    newText: () => 'Text',
    visit: () => undefined,
  });
  editor.select(thingIds('a'));
  const shapes = (): Shape[] =>
    editor.page().things.flatMap((one) => (one.kind === 'shape' ? [one] : []));
  return { editor, commands, shapes };
}

describe('the letters of a shape', () => {
  test('are the shape itself where there is nothing else, and one step back brings them back', async () => {
    const { editor, commands, shapes } = await editing(
      'text;html=1;fontColor=#ff0000;fontSize=20;rotation=30;',
    );
    expect(commands.canOutlineText()).toBe(true);
    expect(await commands.outlineText(block)).toBe(true);
    const [shape, other] = shapes();
    expect(other).toBeUndefined();
    expect(shape?.id).toBe(thingId('a'));
    expect(shape?.name).toBe('Hello there');
    expect(plain(shape?.text ?? [])).toBe('');
    expect(shape?.look.fill).toBe('#ff0000');
    expect(shape?.look.stroke).toBeUndefined();
    expect(shape?.way?.closed).toBe(true);
    expect(shape?.rotation).toBe(30);
    editor.undo();
    expect(plain(shapes()[0]?.text ?? [])).toBe('Hello there');
  });

  test('lie in the shape when it has more than them', async () => {
    const { editor, commands, shapes } = await editing(
      'rounded=0;html=1;fillColor=#00ff00;strokeColor=#000000;fontColor=#0000ff;rotation=90;opacity=50;',
    );
    expect(await commands.outlineText(block)).toBe(true);
    const [shape, form] = shapes();
    expect(plain(shape?.text ?? [])).toBe('');
    expect(shape?.look.fill).toBe('#00ff00');
    expect(form?.parent).toBe(thingId('a'));
    expect(form?.look.fill).toBe('#0000ff');
    expect(form?.look.opacity).toBe(0.5);
    expect([...editor.selection()]).toEqual([form?.id ?? thingId('')]);
    const at = editor.scene().placed.get(form?.id ?? thingId(''));
    expect(at?.rotation).toBe(90);
  });

  test('stay as they are while nobody may edit, or when none can be seen', async () => {
    const fixed = await editing('html=1;', 'Hello', true);
    expect(fixed.commands.canOutlineText()).toBe(false);
    expect(await fixed.commands.outlineText(block)).toBe(false);
    const empty = await editing('html=1;', '');
    expect(empty.commands.canOutlineText()).toBe(false);
    const unseen = await editing('html=1;noLabel=1;', 'Hello');
    expect(unseen.commands.canOutlineText()).toBe(false);
    const locked = await editing('html=1;locked=1;', 'Hello');
    expect(locked.commands.canOutlineText()).toBe(false);
  });

  test('are left alone when they were changed in the meantime', async () => {
    const { editor, commands, shapes } = await editing('html=1;');
    const waiting = commands.outlineText((svg, scale) => {
      commands.remove();
      return block(svg, scale);
    });
    expect(await waiting).toBe(false);
    expect(shapes()).toHaveLength(0);
    expect(editor.selection()).toHaveLength(0);
  });

  test('are drawn alone, in black, without the shape around them', async () => {
    const { commands } = await editing(
      'ellipse;html=1;fillColor=#00ff00;strokeColor=#ff00ff;fontColor=#0000ff;fontSize=20;shadow=1;labelBackgroundColor=#ffff00;',
    );
    let drawn = '';
    let fine = 0;
    await commands.outlineText((svg, scale) => {
      drawn = svg;
      fine = scale;
      return block(svg, scale);
    });
    expect(drawn).toContain('Hello there');
    expect(drawn).not.toMatch(/#00ff00|#ff00ff|#0000ff|#ffff00/u);
    expect(fine).toBeGreaterThan(4);
  });
});
