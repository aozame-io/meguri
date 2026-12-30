/** One scenario of a flow stands out from what it does not pass, and the drawing stays as it is. */
import { expect, test } from 'bun:test';

import { sceneOf } from '../src/draw/scene';
import { measureOn } from '../src/draw/text';
import { readDiagram } from '../src/file/open';
import { fainter } from '../src/shapes/passing';
import { thingId } from './ids';

const node = (id: string, scenarios?: string[]) => ({
  id,
  data: { label: id, stories: [{ id }], ...(scenarios && { scenarios }) },
});
const edge = (source: string, target: string, scenarios?: string[]) => ({
  id: `${source}-${target}`,
  source,
  target,
  data: scenarios === undefined ? {} : { scenarios },
});
const faintOf = async (file: object, scenario = 'buy'): Promise<string[]> => {
  const { pages } = await readDiagram(JSON.stringify({ epic: 'Shop', ...file }));
  const [page] = pages;
  if (page === undefined) throw new Error('no page');
  const now = fainter(page, scenario);
  expect(fainter(page, scenario)).toBe(now);
  return now.flatMap((thing) =>
    thing.kind !== 'layer' && thing.look.opacity < 1 ? [thing.id] : [],
  );
};

test('what the screens say, and lines between two of them', async () => {
  const nodes = [node('shop', ['buy', 'look']), node('cart', ['buy']), node('help', ['look'])];
  const edges = [edge('shop', 'cart'), edge('shop', 'help'), edge('cart', 'shop', ['look'])];
  expect(await faintOf({ nodes, edges })).toEqual(['help', 'shop-help', 'cart-shop']);
});
test('where only the lines say it, the screens at their ends go along', async () => {
  const nodes = [node('shop'), node('cart'), node('help')];
  const edges = [edge('shop', 'cart', ['buy']), edge('shop', 'help', ['look'])];
  expect(await faintOf({ nodes, edges })).toEqual(['help', 'shop-help']);
});
test('a button goes with its screen, and a note beside the screens stays', async () => {
  const shape = (id: string, box: number[]) => ({
    kind: 'shape',
    id,
    shape: 'rectangle',
    parent: 'layer',
    box,
  });
  const placed = (id: string, scenario: string, x: number) => ({
    ...node(id, [scenario]),
    'x-meguri': { box: [x, 0, 390, 720] },
  });
  const file = {
    nodes: [placed('shop', 'buy', 0), placed('help', 'look', 1000)],
    'x-meguri': {
      page: {
        things: [
          shape('a', [10, 10, 50, 50]),
          shape('b', [1010, 10, 50, 50]),
          shape('note', [0, 900, 50, 50]),
        ],
      },
    },
  };
  expect(await faintOf(file)).toEqual(['help', 'b']);
});
test('only the picture on the screen is another one', async () => {
  const { pages } = await readDiagram(
    JSON.stringify({ epic: 'Shop', nodes: [node('help', ['look'])] }),
  );
  const [page] = pages;
  if (page === undefined) throw new Error('no page');
  const scene = sceneOf(page, { measure: measureOn(page, () => 10), live: true, scenario: 'buy' });
  expect(scene.placed.get(thingId('help'))).toMatchObject({
    shape: { look: { opacity: 1 } },
    ruled: { look: { opacity: 0.2 } },
  });
});
