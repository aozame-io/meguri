/** What comes from the list of shapes onto a line, or beside the chosen shape with a line to it. */
import { describe, expect, test } from 'bun:test';

import { assert, integer, property } from 'fast-check';

import { middle } from '../src/canvas/geometry';
import { readDrawio } from '../src/file/read';
import type { Line, Shape } from '../src/model';
import { thingId, thingIds } from './ids';
import { cells, vertex } from './samples';
import { open } from './toldEditor';

const at = (x: number, y: number): string =>
  `x="${String(x)}" y="${String(y)}" width="100" height="40"`;
const edge = (style = '', points = '', more = ''): string =>
  `<mxCell id="l" value="yes" style="${style}" edge="1" parent="1" source="a" target="b" ${more}><mxGeometry relative="1" as="geometry">${points}</mxGeometry></mxCell>`;
const via = (...points: readonly (readonly [number, number])[]): string =>
  `<Array as="points">${points.map(([x, y]) => `<mxPoint x="${String(x)}" y="${String(y)}"/>`).join('')}</Array>`;
const label = (id: string, x: number): string =>
  `<mxCell id="${id}" value="${id}" style="edgeLabel;html=1;" vertex="1" connectable="0" parent="l"><mxGeometry x="${String(x)}" relative="1" as="geometry"/></mxCell>`;
/** Two shapes in a row, 300 apart, with a line between them at the height of 20. */
const drawn = async (line = edge('endArrow=block;'), more = '') => {
  const { editor, commands } = open(
    await readDrawio(
      cells(vertex('a', 'A', '', at(0, 0)) + vertex('b', 'B', '', at(400, 0)) + line + more),
    ),
  );
  const shape = (id: string): Shape | undefined =>
    editor.page().things.find((one): one is Shape => one.kind === 'shape' && one.id === id);
  return {
    editor,
    commands,
    shape,
    lines: (): Line[] => editor.page().things.filter((one) => one.kind === 'line'),
    /** Lets it go there, as the list does. */
    drop: (what: string, x: number, y: number): Shape | undefined => {
      const made = commands.withNewOnLine(what, { x, y });
      if (made === undefined) return undefined;
      commands.put(made);
      return shape(editor.selection()[0] ?? '');
    },
  };
};

describe('a shape that is let go on a line', () => {
  test('comes between the two, with the look of the line on both halves and its text on the first', async () => {
    const { lines, drop } = await drawn(
      edge('endArrow=block;startArrow=oval;strokeColor=#ff0000;'),
    );
    const made = drop('rectangle', 250, 24);
    const [first, second, third] = lines();
    expect(third).toBeUndefined();
    expect(first).toMatchObject({ id: 'l', from: { thing: 'a' }, to: { thing: made?.id } });
    expect(second).toMatchObject({ from: { thing: made?.id }, to: { thing: 'b' }, text: [] });
    expect(first?.text).toHaveLength(1);
    expect(second?.look).toEqual(first?.look);
    expect([second?.start, second?.end]).toEqual([first?.start, first?.end]);
    expect(second?.id).not.toBe('l');
  });
  test('has its middle on the line, so that both halves stay straight', async () => {
    const { editor, drop, lines } = await drawn();
    const made = drop('ellipse', 250, 27);
    expect(made && middle(made.box).y).toBe(20);
    lines().forEach(({ id }) => {
      const points = editor.scene().lines.get(id)?.points ?? [];
      expect(new Set(points.map(({ y }) => y))).toEqual(new Set([20]));
    });
  });
  test('is one step to take back', async () => {
    const { editor, drop } = await drawn();
    const before = editor.page();
    drop('rectangle', 250, 20);
    editor.undo();
    expect(editor.page()).toEqual(before);
    expect(editor.canUndo()).toBe(false);
  });
  test('each bend stays with its half', async () => {
    const points = via([150, 200], [350, 200]);
    const { drop, lines } = await drawn(edge('', points));
    drop('rectangle', 250, 200);
    expect(lines().map((line) => line.via)).toEqual([[{ x: 150, y: 200 }], [{ x: 350, y: 200 }]]);
  });
  test('a text at the far end goes with that end', async () => {
    const { drop, lines, shape } = await drawn(edge(), label('near', -0.8) + label('far', 0.8));
    drop('rectangle', 250, 20);
    expect(shape('near')?.parent).toBe(thingId('l'));
    expect(shape('far')?.parent).toBe(lines()[1]?.id);
  });
  test('beside the line, on a locked one, and to hold others, it is a shape like any other', async () => {
    const { drop } = await drawn();
    expect(drop('rectangle', 250, 60)).toBeUndefined();
    expect(drop('swimlane', 250, 20)).toBeUndefined();
    expect(drop('text', 250, 20)).toBeUndefined();
    const locked = await drawn(edge('locked=1;'));
    expect(locked.drop('rectangle', 250, 20)).toBeUndefined();
    const hidden = await drawn(edge('', '', 'visible="0"'));
    expect(hidden.drop('rectangle', 250, 20)).toBeUndefined();
  });
  test('of two lines there, it goes onto the nearer one', async () => {
    const other = edge().replaceAll('"l"', '"m"').replace('source="a" target="b"', '');
    const loose = other.replace(
      '</mxGeometry>',
      '<mxPoint x="100" y="32" as="sourcePoint"/><mxPoint x="400" y="32" as="targetPoint"/></mxGeometry>',
    );
    const { drop, lines } = await drawn(edge(), loose);
    const made = drop('rectangle', 250, 30);
    expect(lines().find(({ id }) => id === 'm')?.to.thing).toBe(made?.id);
    expect(lines().find(({ id }) => id === 'l')?.to.thing).toBe(thingId('b'));
  });
  test('wherever it lands on a bent line, the two ends stay, and no bend is lost or turned around', async () => {
    const points = via([150, 200], [250, 100], [350, 200]);
    await assert(
      property(integer({ min: 0, max: 100 }), async (part) => {
        const { editor, drop, lines } = await drawn(edge('', points));
        const way = editor.scene().lines.get(thingId('l'))?.points ?? [];
        const from = way[Math.floor((part / 101) * (way.length - 1))] ?? { x: 0, y: 0 };
        drop('rectangle', from.x, from.y);
        const [first, second] = lines();
        expect([first?.from.thing, second?.to.thing]).toEqual(thingIds('a', 'b'));
        expect(first?.to.thing).toBe(second?.from.thing);
        const kept = [...(first?.via ?? []), ...(second?.via ?? [])];
        const all = [
          { x: 150, y: 200 },
          { x: 250, y: 100 },
          { x: 350, y: 200 },
        ];
        expect(kept).toEqual(all);
      }),
      { numRuns: 30 },
    );
  });
});

describe('room for it', () => {
  /** One under the other, 40 apart, with one more below them and one above. */
  const tight = () =>
    drawn(
      '',
      vertex('c', 'C', '', at(0, 80)) +
        vertex('d', 'D', '', at(0, 300)) +
        edge('exitX=0.5;exitY=1;entryX=0.5;entryY=0;').replace('target="b"', 'target="c"'),
    );
  test('is made where the two stand too near, and what comes after them goes along', async () => {
    const { editor, drop, shape } = await tight();
    const made = drop('rectangle', 50, 60);
    expect(made?.box.y).toBe(80);
    const end = (made?.box.y ?? 0) + (made?.box.height ?? 0);
    expect(shape('c')?.box.y).toBe(end + 40);
    expect(shape('d')?.box.y).toBe(300 + end + 40 - 80);
    expect([shape('a')?.box.y, shape('b')?.box.y]).toEqual([0, 0]);
    editor.undo();
    expect(shape('c')?.box.y).toBe(80);
  });
  test('is not made where there is enough: only the new one goes away from the edge', async () => {
    const { drop, shape } = await drawn();
    const made = drop('rectangle', 120, 20);
    expect(made?.box.x).toBe(140);
    expect(shape('b')?.box.x).toBe(400);
  });
  test('is not made on a slide, or by moving what is locked', async () => {
    const { editor, drop, shape } = await tight();
    editor.edit((page) => ({
      ...page,
      things: page.things.map((one) => (one.id === 'd' ? { ...one, locked: true } : one)),
    }));
    drop('rectangle', 50, 60);
    expect(shape('d')?.box.y).toBe(300);
    const slide = await tight();
    slide.editor.edit((page) => ({ ...page, slide: { width: 960, height: 540 } }));
    slide.drop('rectangle', 50, 60);
    expect(slide.shape('c')?.box.y).toBe(80);
  });
});

describe('a shape that is added to the chosen one', () => {
  test('stands below it, joined, when nothing hangs there yet', async () => {
    const { editor, commands, lines, shape } = await drawn('');
    editor.select(thingIds('a'));
    expect(commands.addJoined('ellipse')).toBe(true);
    const [id = ''] = editor.selection();
    expect(shape(id)).toMatchObject({ shape: 'ellipse' });
    expect(shape(id)?.box.y).toBeGreaterThan(40);
    expect(lines()).toMatchObject([{ from: { thing: 'a' }, to: { thing: id } }]);
    editor.undo();
    expect(lines()).toEqual([]);
  });
  test('stands beside an icon, whose name is below it', async () => {
    const { editor, commands, shape } = await drawn('');
    commands.addToMiddle('netServer');
    const [icon = ''] = editor.selection();
    commands.addJoined('netServer');
    const [next = ''] = editor.selection();
    expect(shape(next)?.box.y).toBe(shape(icon)?.box.y ?? Number.NaN);
    expect(shape(next)?.box.x).toBeGreaterThan(shape(icon)?.box.x ?? Number.NaN);
  });
  test('stands on the side of the others, not on top of them', async () => {
    const { editor, commands, shape } = await drawn();
    editor.select(thingIds('a'));
    commands.addJoined('rhombus');
    const [first = ''] = editor.selection();
    expect(shape(first)?.box.x).toBeGreaterThan(100);
    editor.select(thingIds('a'));
    commands.addJoined('rhombus');
    const [second = ''] = editor.selection();
    expect(shape(second)?.box).not.toEqual(
      shape(first)?.box ?? { x: 0, y: 0, width: 0, height: 0 },
    );
  });
  test('goes on in the way that the line came', async () => {
    const { editor, commands, shape } = await drawn();
    editor.select(thingIds('b'));
    commands.addJoined('ellipse');
    expect(shape(editor.selection()[0] ?? '')?.box.x).toBeGreaterThan(500);
  });
  test('needs one chosen shape, and a drawing that can be changed', async () => {
    const { editor, commands } = await drawn();
    expect(commands.addJoined('ellipse')).toBe(false);
    editor.select(thingIds('a', 'b'));
    expect(commands.addJoined('ellipse')).toBe(false);
    editor.select(thingIds('l'));
    expect(commands.addJoined('ellipse')).toBe(false);
    editor.select(thingIds('a'));
    editor.set({ fixed: true });
    expect(commands.addJoined('ellipse')).toBe(false);
    expect(editor.canUndo()).toBe(false);
  });
});
