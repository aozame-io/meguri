/** What is written into a file of screens, and what is kept beside. */
import { describe, expect, test } from 'bun:test';

import { newLine, newShape } from '../src/file/fresh';
import { readDiagram, writeDiagram } from '../src/file/open';
import {
  endAt,
  endOn,
  newLayer,
  newPage,
  plain,
  richOf,
  type Diagram,
  type Shape,
} from '../src/model';
import {
  FILE,
  open,
  written,
  thingsOf,
  shapeOf,
  edited,
  changed,
  layerOf,
  expectKept,
  expectKeptUnordered,
} from './flowSamples';
import { thingId } from './ids';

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
    const added = { ...newShape('rectangle', thingId(layer), box), text: richOf('Thanks') };
    const line = newLine(thingId(layer), endAt(thingId('valid')), endAt(added.id), 'around');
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
    const free = newLine(layer.id, endAt(thingId('shop')), endOn({ x: 9, y: 9 }), 'straight');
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
      ...newShape('rectangle', thingId(parent ?? ''), {
        x: box.x + 9,
        y: box.y + 9,
        width: 80,
        height: 30,
      }),
      id: thingId('buy'),
    };
  };
  const withButton = async (): Promise<Diagram> => {
    const diagram = await open();
    const { parent } = shapeOf(diagram, 'shop');
    const line = {
      ...newLine(thingId(parent ?? ''), endAt(thingId('buy')), endAt(thingId('cancel')), 'around'),
      id: thingId('off'),
    };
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
    expect(line?.kind === 'line' ? line.from.thing : undefined).toBe(thingId('buy'));
    expect(writeDiagram(again)).toBe(text);
  });
  test('loses the line that was put elsewhere by hand', async () => {
    const file = written(await withButton());
    const edges = file.edges.map((edge) =>
      edge['id'] === 'off' ? { ...edge, source: 'valid' } : edge,
    );
    const line = thingsOf(await open({ ...file, edges })).find(({ id }) => id === 'off');
    expect(line?.kind === 'line' ? line.from.thing : undefined).toBe(thingId('valid'));
  });
  test('a frame around screens is none either', async () => {
    const diagram = await open();
    const { box, parent } = shapeOf(diagram, 'shop');
    const around = {
      ...newShape('rectangle', thingId(parent ?? ''), {
        x: box.x - 50,
        y: box.y - 50,
        width: box.width + 100,
        height: box.height + 100,
      }),
      id: thingId('part'),
    };
    const { nodes } = written(edited(diagram, (things) => [around, ...things]));
    expect(nodes.map(({ id }) => id)).not.toContain('part');
  });
});
