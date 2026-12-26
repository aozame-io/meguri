/** `*.flow.json`: opened as screens and moves, and written back without losing anything. */
import { describe, expect, test } from 'bun:test';

import { newLine, newShape } from '../src/file/fresh';
import { formatOf, readDiagram, writeDiagram } from '../src/file/open';
import { entry, list, partsOf, type Entry } from '../src/file/values';
import {
  endAt,
  endOn,
  newLayer,
  newPage,
  plain,
  richOf,
  type Diagram,
  type Shape,
  type Thing,
} from '../src/model';

const FILE = {
  $schema: 'https://example.com/flow.schema.json',
  epic: 'Order',
  title: 'Pages/Order flow',
  scenarios: [{ id: 'buy', label: 'Buy coffee' }],
  nodes: [
    {
      id: 'shop',
      type: 'screen',
      data: {
        label: 'Shop',
        stories: [{ id: 'shop--default' }, { id: 'shop--full', label: 'Full' }],
        scenarios: ['buy', 'typo'],
        status: 'done',
      },
    },
    { id: 'valid', data: { label: 'Valid?', kind: 'decision' } },
    { id: 'cancel', data: { label: 'Cancel', noStoryReason: 'Planned for May' } },
  ],
  edges: [
    { id: 'pay', source: 'shop', target: 'valid', label: 'Pay', data: { scenarios: ['buy'] } },
    { id: 'cancel', source: 'valid', target: 'cancel', animated: true },
  ],
};
type Written = Entry & { nodes: Entry[]; edges: Entry[] };
const open = (file: object = FILE): Promise<Diagram> => readDiagram(JSON.stringify(file));
const written = (diagram: Diagram): Written => {
  const file = entry(JSON.parse(writeDiagram(diagram)), '');
  const { need } = partsOf(file, '');
  return { ...file, nodes: need('nodes', list(entry)), edges: need('edges', list(entry)) };
};
const thingsOf = (diagram: Diagram): readonly Thing[] => diagram.pages[0]?.things ?? [];
const shapeOf = (diagram: Diagram, id: string): Shape => {
  const found = thingsOf(diagram).find((thing) => thing.id === id);
  if (found?.kind !== 'shape') throw new Error(`no shape ${id}`);
  return found;
};
const edited = (
  diagram: Diagram,
  edit: (things: readonly Thing[]) => readonly Thing[],
): Diagram => ({
  ...diagram,
  pages: diagram.pages.map((page, i) => (i === 0 ? { ...page, things: edit(page.things) } : page)),
});
const changed = (diagram: Diagram, id: string, by: Partial<Shape>): Diagram =>
  edited(diagram, (things) =>
    things.map((thing) => {
      if (thing.id !== id || thing.kind !== 'shape') return thing;
      return { ...thing, ...by };
    }),
  );
const layerOf = (diagram: Diagram): string => thingsOf(diagram)[0]?.id ?? '';
/** Written and read again, it is the same drawing. */
async function expectKept(diagram: Diagram): Promise<Written> {
  const again = await readDiagram(writeDiagram(diagram));
  expect(again.pages).toEqual([...diagram.pages]);
  return written(diagram);
}

/** As `expectKept`, for things in an order that only a file with other shapes keeps: screens first, then moves. */
async function expectKeptUnordered(diagram: Diagram): Promise<Written> {
  const again = await readDiagram(writeDiagram(diagram));
  const byId = (of: Diagram): Thing[] => thingsOf(of).toSorted((a, b) => a.id.localeCompare(b.id));
  expect(byId(again)).toEqual(byId(diagram));
  return written(diagram);
}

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
      ['pay', 'shop', 'valid'],
      ['cancel~', 'valid', 'cancel'],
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

describe('written', () => {
  test('a file that was only read is as it was', async () => {
    expect(await expectKept(await open())).toEqual(FILE);
  });
  test('a new name, another story and no scenario go to their places', async () => {
    const file = written(
      changed(await open(), 'shop', {
        text: richOf('Store'),
        data: [{ name: 'screen', value: 'shop--full' }],
      }),
    );
    expect(file.nodes[0]).toEqual({
      id: 'shop',
      type: 'screen',
      data: {
        label: 'Store',
        stories: [{ id: 'shop--full', label: 'Full' }, { id: 'shop--default' }],
        status: 'done',
      },
    });
    expect(file['x-meguri']).toBeUndefined();
  });
  test('new screens, branches and moves are nodes and edges', async () => {
    const diagram = await open();
    const layer = layerOf(diagram);
    const box = { x: 0, y: 2000, width: 390, height: 720 };
    const added = { ...newShape('rectangle', layer, box), text: richOf('Thanks') };
    const line = newLine(layer, endAt('valid'), endAt(added.id), 'around');
    const next = edited(diagram, (things) => [...things, added, line]);
    const file = await expectKeptUnordered(next);
    expect(file.nodes[3]).toMatchObject({ id: added.id, data: { label: 'Thanks' } });
    expect(file.edges[2]).toMatchObject({ id: line.id, source: 'valid', target: added.id });
  });
  test('when one screen is moved, the places of all are kept', async () => {
    const diagram = await open();
    const moved = changed(diagram, 'shop', { box: { x: -700, y: 30, width: 390, height: 720 } });
    const file = await expectKept(moved);
    file.nodes.forEach((node) => {
      expect(node['x-meguri']).toHaveProperty('box');
    });
    // One that is added to the file by hand stands below them
    const more = { ...file, nodes: [...file.nodes, { id: 'new', data: { label: 'New' } }] };
    const again = await open(more);
    expect(shapeOf(again, 'shop').box).toEqual(shapeOf(moved, 'shop').box);
    expect(shapeOf(again, 'new').box.y).toBeGreaterThan(720);
  });
  test('a screen of another size says so to every reader of the file', async () => {
    const { box } = shapeOf(await open(), 'shop');
    const diagram = changed(await open(), 'shop', { box: { ...box, width: 800, height: 600 } });
    const { nodes } = await expectKept(diagram);
    expect(nodes[0]?.['data']).toMatchObject({ 'x-screen': { width: 800, height: 600 } });
  });
  test('looks, data, notes, layers and pages that the file has no place for are kept beside', async () => {
    const diagram = await open();
    const shop = shapeOf(diagram, 'shop');
    const styled = changed(diagram, 'shop', {
      look: { ...shop.look, fill: '#ffeeaa', stroke: undefined },
      data: [...(shop.data ?? []), { name: 'owner', value: 'Mika' }],
    });
    const layer = { ...newLayer(), text: richOf('Notes') };
    const note = newShape('note', layer.id, { x: 5, y: 5, width: 80, height: 40 });
    const free = newLine(layer.id, endAt('shop'), endOn({ x: 9, y: 9 }), 'straight');
    const next = edited(styled, ([first, ...things]) => [
      ...(first === undefined ? [] : [first]),
      layer,
      note,
      ...things,
      free,
    ]);
    const pages = [...next.pages.map((page) => ({ ...page, grid: false })), newPage('More')];
    const file = await expectKept({ ...next, pages });
    // The other readers still see the same screens and moves
    expect(file.nodes.map(({ id }) => id)).toEqual(['shop', 'valid', 'cancel']);
    expect(file.nodes[0]?.['data']).toEqual(FILE.nodes[0]?.data);
  });
  test('what was changed by hand in the file wins over what is kept beside', async () => {
    const diagram = changed(await open(), 'shop', {
      data: [
        { name: 'screen', value: 'shop--default' },
        { name: 'owner', value: 'Mika' },
      ],
    });
    const file = writeDiagram(diagram)
      .replace('"label": "Shop"', '"label": "Store"')
      .replace('shop--default', 'shop--new')
      .replace('"target": "valid"', '"target": "cancel"');
    const again = await readDiagram(file);
    const shop = shapeOf(again, 'shop');
    expect(plain(shop.text)).toBe('Store');
    expect(shop.data).toEqual([
      { name: 'screen', value: 'shop--new' },
      { name: 'owner', value: 'Mika' },
    ]);
    expect(thingsOf(again).find(({ id }) => id === 'pay')).toMatchObject({
      to: { thing: 'cancel' },
    });
  });
  test('a file of a later version is refused', async () => {
    await expect(open({ ...FILE, 'x-meguri': { version: 99 } })).rejects.toMatchObject({
      isNewer: true,
    });
  });
});

describe('a button drawn on a screen', () => {
  const button = (diagram: Diagram): Shape => {
    const { box, parent } = shapeOf(diagram, 'shop');
    return {
      ...newShape('rectangle', parent ?? '', { x: box.x + 9, y: box.y + 9, width: 80, height: 30 }),
      id: 'buy',
    };
  };
  const withButton = async (): Promise<Diagram> => {
    const diagram = await open();
    const { parent } = shapeOf(diagram, 'shop');
    const line = { ...newLine(parent ?? '', endAt('buy'), endAt('cancel'), 'around'), id: 'off' };
    return edited(diagram, (things) => [...things, button(diagram), line]);
  };
  test('is no screen of its own, and its line is a move of the screen', async () => {
    const { nodes, edges } = written(await withButton());
    expect(nodes.map(({ id }) => id)).toEqual(['shop', 'valid', 'cancel']);
    expect(edges.at(-1)).toMatchObject({ id: 'off', source: 'shop', target: 'cancel' });
  });
  test('comes back with its line', async () => {
    const text = writeDiagram(await withButton());
    const again = await readDiagram(text);
    const line = thingsOf(again).find(({ id }) => id === 'off');
    expect(line?.kind === 'line' ? line.from.thing : undefined).toBe('buy');
    expect(writeDiagram(again)).toBe(text);
  });
  test('loses the line that was put elsewhere by hand', async () => {
    const file = written(await withButton());
    const edges = file.edges.map((edge) =>
      edge['id'] === 'off' ? { ...edge, source: 'valid' } : edge,
    );
    const line = thingsOf(await open({ ...file, edges })).find(({ id }) => id === 'off');
    expect(line?.kind === 'line' ? line.from.thing : undefined).toBe('valid');
  });
  test('a frame around screens is none either', async () => {
    const diagram = await open();
    const { box, parent } = shapeOf(diagram, 'shop');
    const around = {
      ...newShape('rectangle', parent ?? '', {
        x: box.x - 50,
        y: box.y - 50,
        width: box.width + 100,
        height: box.height + 100,
      }),
      id: 'part',
    };
    const { nodes } = written(edited(diagram, (things) => [around, ...things]));
    expect(nodes.map(({ id }) => id)).not.toContain('part');
  });
});
