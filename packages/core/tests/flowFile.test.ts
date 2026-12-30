/** `*.flow.json`: opened as screens and moves, and written back without losing anything. */
import { describe, expect, test } from 'bun:test';

import { formatOf } from '../src/file/open';
import { plain } from '../src/model';
import { FILE, open, thingsOf, shapeOf } from './flowSamples';
import { thingIds } from './ids';

describe('opened', () => {
  test('a screen has its name above it, its first story and the window of a phone', async () => {
    const diagram = await open();
    expect(formatOf(diagram)).toBe('flow');
    expect(diagram.pages[0]?.name).toBe('Pages/Order flow');
    const { text, data, box, textLook } = shapeOf(diagram, 'shop');
    expect(plain(text)).toBe('Shop');
    expect(textLook.beside).toEqual({ x: 0, y: -1 });
    expect(data).toEqual([
      { name: 'screen', value: 'shop--default' },
      { name: 'scenarios', value: 'buy, typo' },
    ]);
    expect([box.width, box.height]).toEqual([390, 720]);
    expect(shapeOf(diagram, 'valid').shape).toBe('rhombus');
  });
  test('the moves join the screens, from the left to the right', async () => {
    const diagram = await open();
    const lines = thingsOf(diagram).filter((thing) => thing.kind === 'line');
    // The second one has the id of a node, which a drawing has only once
    expect(lines.map(({ id, from, to }) => [id, from.thing, to.thing])).toEqual([
      thingIds('pay', 'shop', 'valid'),
      thingIds('cancel~', 'valid', 'cancel'),
    ]);
    const [a, b, c] = ['shop', 'valid', 'cancel'].map((id) => shapeOf(diagram, id).box);
    expect((a?.x ?? 0) + (a?.width ?? 0)).toBeLessThan(b?.x ?? 0);
    expect((b?.x ?? 0) + (b?.width ?? 0)).toBeLessThan(c?.x ?? 0);
  });
  test('the texts of a way there and back do not lie on each other', async () => {
    const back = { id: 'fix', source: 'valid', target: 'shop', label: 'Fix it' };
    const lines = thingsOf(await open({ ...FILE, edges: [...FILE.edges, back] })).filter(
      (thing) => thing.kind === 'line',
    );
    const aside = { x: -0.3, y: 14 };
    expect(lines.map(({ textAt }) => textAt)).toEqual([aside, { x: 0, y: 0 }, aside]);
  });
  test('the size of the window comes from the file, or from the screen', async () => {
    const [first, ...rest] = FILE.nodes;
    const small = { ...first, data: { ...first?.data, 'x-screen': { width: 100, height: 50 } } };
    const diagram = await open({
      ...FILE,
      'x-screen': { width: 1280, height: 800 },
      nodes: [small, ...rest],
    });
    expect(shapeOf(diagram, 'shop').box).toMatchObject({ width: 100, height: 50 });
    expect(shapeOf(diagram, 'cancel').box).toMatchObject({ width: 1280, height: 800 });
  });
  test.each([
    [{ ...FILE, edges: [{ id: 'e', source: 'shop', target: 'nowhere' }] }, 'edges[0].target'],
    [{ ...FILE, nodes: [...FILE.nodes, FILE.nodes[0]] }, 'nodes[3].id'],
    [{ ...FILE, nodes: [{ id: 'a', data: {} }], edges: [] }, 'nodes[0].data.label'],
    [{ ...FILE, 'x-screen': { width: 0, height: 5 } }, 'x-screen'],
  ])('a wrong file says where it is wrong %#', async (file, place) => {
    await expect(open(file)).rejects.toThrow(place);
  });
});
