/** Places that files of draw.io count in another way than we do, and forms that they say with a list. */
import { describe, expect, test } from 'bun:test';

import { sceneOf } from '../src/draw/scene';
import { guessed } from '../src/draw/text';
import { readDiagram } from '../src/file/open';
import { writeDrawio } from '../src/file/write';
import type { Diagram, Page, Thing } from '../src/model';
import { thingId } from './ids';

const DRAWN = { measure: guessed, live: false } as const;
const shape = (id: string, style: string, place: string, parent = '1'): string =>
  `<mxCell id="${id}" style="${style}" vertex="1" parent="${parent}"><mxGeometry ${place} as="geometry"/></mxCell>`;
const line = (style: string, geometry: string, value = ''): string =>
  `<mxCell id="l" value="${value}" style="${style}" edge="1" parent="1" source="a"><mxGeometry ${geometry} as="geometry"><mxPoint x="300" y="300" as="targetPoint"/></mxGeometry></mxCell>`;
const read = (...cells: readonly string[]): Promise<Diagram> =>
  readDiagram(
    `<mxGraphModel><root><mxCell id="0"/><mxCell id="1" parent="0"/>${cells.join('')}</root></mxGraphModel>`,
  );
function pageOf({ pages }: Diagram): Page {
  const [page] = pages;
  if (page === undefined) throw new Error('No page');
  return page;
}
const changedIn = (diagram: Diagram, id: string, change: (thing: Thing) => Thing): Diagram => {
  const page = pageOf(diagram);
  const things = page.things.map((thing) => (thing.id === id ? change(thing) : thing));
  return { ...diagram, pages: [{ ...page, things }] };
};

describe('in a turned group', () => {
  const GROUP = shape('g', 'group;rotation=90;', 'x="100" y="100" width="100" height="60"');
  const INNER = shape('i', 'rotation=30;', 'x="10" y="5" width="20" height="20"', 'g');
  test('a shape keeps the place and the turn that the file says', async () => {
    const placed = sceneOf(pageOf(await read(GROUP, INNER)), DRAWN).placed.get(thingId('i'));
    expect(placed?.rotation).toBe(30);
    expect(placed?.box.x).toBeCloseTo(110, 1);
    expect(placed?.box.y).toBeCloseTo(105, 1);
  });
  test('it is written as it was, also when something else of it changes', async () => {
    const diagram = await read(GROUP, INNER);
    expect(writeDrawio(diagram)).toContain(INNER);
    const next = writeDrawio(changedIn(diagram, 'i', (thing) => ({ ...thing, locked: true })));
    expect(next).toContain('rotation=30');
    const placed = sceneOf(pageOf(await readDiagram(next)), DRAWN).placed.get(thingId('i'));
    expect(placed?.box.x).toBeCloseTo(110, 1);
    expect(placed?.box.y).toBeCloseTo(105, 1);
  });
});

describe('a fixed place on a shape', () => {
  const BOX = 'x="0" y="0" width="100" height="40"';
  test.each([
    ['direction=south;', '', { x: 0.75, y: 1 }],
    ['direction=west;', '', { x: 0, y: 0.75 }],
    ['flipH=1;', '', { x: 1, y: 0.25 }],
    ['flipH=1;', 'exitPerimeter=0;', { x: 0, y: 0.25 }],
    ['direction=south;flipV=1;', 'exitPerimeter=0;', { x: 0.75, y: 0 }],
  ])('on one with %s and %s', async (style, more, at) => {
    const way = line(`exitX=1;exitY=0.25;${more}`, 'relative="1"');
    const diagram = await read(shape('a', style, BOX), way);
    const found = pageOf(diagram).things.find((thing) => thing.kind === 'line');
    expect(found?.kind === 'line' && found.from.at).toEqual(at);
    expect(writeDrawio(diagram)).toContain('exitX=1;exitY=0.25;');
  });
});

test('the text of a line stands in its middle where the file does not say that its place is along it', async () => {
  const textAt = async (geometry: string) => {
    const found = pageOf(await read(line('', geometry, 'Hi'))).things.at(-1);
    return found?.kind === 'line' ? found.textAt : undefined;
  };
  expect(await textAt('x="110" y="49.5" width="100" height="100"')).toEqual({ x: 0, y: 0 });
  expect(await textAt('x="0.5" y="4" relative="1"')).toEqual({ x: 0.5, y: 4 });
});

test('the parts and colors of a pie and the size of a grid are kept, and drawn', async () => {
  const pie = shape(
    'p',
    'shape=mxgraph.mockup.graphics.pieChart;parts=1,3;partColors=#ff0000,#00ff00;',
    'width="100" height="100"',
  );
  const grid = shape(
    'q',
    'shape=mxgraph.mockup.graphics.iconGrid;gridSize=1,1;',
    'width="9" height="9"',
  );
  const diagram = await read(pie, grid);
  const marks = JSON.stringify(sceneOf(pageOf(diagram), DRAWN).marks);
  expect(marks).toContain('#ff0000');
  expect(marks).toContain('#00ff00');
  const fresh = changedIn(diagram, 'p', (thing) => ({ ...thing, kept: undefined }));
  expect(writeDrawio(fresh)).toContain('partColors=#ff0000,#00ff00;');
  expect(writeDrawio(diagram)).toContain('gridSize=1,1;');
});

test.each([
  ['shape=mxgraph.networks.comm_link_edge', 'bolt'],
  ['shape=mxgraph.lean_mapping.electronic_info_flow_edge', 'zigzag'],
  ['shape=arrow', 'arrow'],
])('a line with %s is drawn as one, and keeps its name', async (style, as) => {
  const diagram = await read(line(`${style};endArrow=none;`, 'relative="1"'));
  const found = pageOf(diagram).things.at(-1);
  expect(found?.kind === 'line' && found.body?.as === as).toBe(true);
  expect(writeDrawio(diagram)).toContain(`${style};`);
});
