/** The columns, rows and squares that frames are laid out by, what a file keeps of them, and edges that are pulled to them. */
import { expect, test } from 'bun:test';

import { snappedEdges } from '../src/canvas/snapping';
import { columnBoxes, columnsFor, rowBoxes, soundColumns } from '../src/columns';
import { withColumns, withSquares } from '../src/editor/frameColumns';
import { readDiagram, writeDiagram } from '../src/file/open';
import { readDrawio } from '../src/file/read';
import type { Diagram } from '../src/model';
import { cells, fileOf, vertex } from './samples';

const FRAME = { x: 100, y: 50, width: 400, height: 300 };
const read = (style: string): Promise<Diagram> =>
  readDrawio(fileOf(cells(vertex('f', '', `container=1;${style}`, 'width="400" height="300"'))));
const columnsIn = ({ pages: [page] }: Diagram): unknown => {
  const frame = page?.things.find(({ id }) => id === 'f');
  return frame?.kind === 'shape' ? frame.columns : 'no frame';
};

test('the columns share the room between the margins', () => {
  const boxes = columnBoxes(FRAME, { count: 4, gap: 20, margin: 10 });
  expect(boxes.map(({ x, width }) => [x, width])).toEqual([
    [110, 80],
    [210, 80],
    [310, 80],
    [410, 80],
  ]);
  expect(columnBoxes(FRAME, { count: 12, gap: 40, margin: 0 })).toEqual([]);
  expect(soundColumns({ count: 0.2, gap: -4, margin: 9999 })).toEqual({
    count: 1,
    gap: 0,
    margin: 1000,
  });
});

test('both forms of files keep them, and what cannot be read stays in the style', async () => {
  const diagram = await read('meguriColumns=6 12 24;');
  const columns = { count: 6, gap: 12, margin: 24 };
  expect(columnsIn(diagram)).toEqual(columns);
  expect(columnsIn(await readDiagram(writeDiagram(diagram, 'json')))).toEqual(columns);
  const other = await read('meguriColumns=many;');
  expect(columnsIn(other)).toBeUndefined();
  expect(writeDiagram(other, 'drawio')).toContain('meguriColumns=many');
  const [page] = other.pages;
  if (page === undefined) throw new Error('no page');
  const given = { ...other, pages: [withColumns(page, { ids: ['f'] }, { gap: 8 })] };
  expect(columnsIn(given)).toEqual({ ...columnsFor(400), gap: 8 });
  expect(columnsIn(await readDiagram(writeDiagram(given, 'drawio')))).toEqual({
    count: 4,
    gap: 8,
    margin: 16,
  });
  expect(withColumns(page, { ids: ['f'] }, undefined).things.at(-1)).toMatchObject({
    columns: undefined,
  });
});

test('only the pulled edges go to the edges of others, when they are near', () => {
  const box = { x: 0, y: 0, width: 97, height: 40 };
  const others = [{ x: 100, y: 60, width: 50, height: 43 }];
  const pulls = { x: 1, y: 0 };
  const onto = snappedEdges(box, others, { reach: 6, pulls });
  expect(onto.box).toEqual({ ...box, width: 100 });
  expect(onto.axes).toEqual(['x']);
  expect(onto.lines).toEqual([{ from: { x: 100, y: 0 }, to: { x: 100, y: 103 } }]);
  expect(snappedEdges(box, others, { reach: 2, pulls }).axes).toEqual([]);
  // The left edge, with the right one where it is
  const left = snappedEdges({ ...box, x: 148 }, others, { reach: 6, pulls: { x: -1, y: 0 } });
  expect(left.box).toEqual({ ...box, x: 150, width: 95 });
});

test('rows share the height as columns share the width', () => {
  const boxes = rowBoxes(FRAME, { count: 2, gap: 20, margin: 40 });
  expect(boxes).toEqual([
    { ...FRAME, y: 90, height: 100 },
    { ...FRAME, y: 210, height: 100 },
  ]);
  expect(rowBoxes(FRAME, undefined)).toEqual([]);
  expect(rowBoxes(FRAME, { count: 3, gap: 0, margin: 150 })).toEqual([]);
});

test('both forms of files keep rows and squares, beside the columns', async () => {
  const diagram = await read('meguriColumns=2;meguriRows=3 4 5;meguriSquares=12.5;');
  const frame = (of: Diagram): unknown => of.pages[0]?.things.find(({ id }) => id === 'f');
  const wanted = {
    columns: { count: 2, gap: 0, margin: 0 },
    rows: { count: 3, gap: 4, margin: 5 },
    squares: 12.5,
  };
  expect(frame(diagram)).toMatchObject(wanted);
  expect(frame(await readDiagram(writeDiagram(diagram, 'json')))).toMatchObject(wanted);
  const [page] = diagram.pages;
  if (page === undefined) throw new Error('no page');
  const changed = withSquares(withColumns(page, { ids: ['f'], as: 'rows' }, { gap: 9 }), ['f'], 0);
  const text = writeDiagram({ ...diagram, pages: [changed] }, 'drawio');
  expect(frame(await readDrawio(text))).toMatchObject({
    ...wanted,
    rows: { count: 3, gap: 9, margin: 5 },
    // Squares without a size would be no squares
    squares: 1,
  });
  const bare = withSquares(
    withColumns(changed, { ids: ['f'], as: 'rows' }, undefined),
    ['f'],
    undefined,
  );
  const without = writeDiagram({ ...diagram, pages: [bare] }, 'drawio');
  expect(without).not.toMatch(/meguriRows|meguriSquares/u);
  expect(without).toContain('meguriColumns=2');
});

test('rows begin with as many as the height has room for, and only frames have them', async () => {
  const { pages } = await read('');
  const [page] = pages;
  if (page === undefined) throw new Error('no page');
  expect(withColumns(page, { ids: ['f'], as: 'rows' }, {}).things.at(-1)).toMatchObject({
    rows: columnsFor(300),
  });
  const layer = page.things.find(({ kind }) => kind === 'layer');
  const same = withSquares(page, [layer?.id ?? ''], 8).things.find(({ id }) => id === layer?.id);
  expect(same).toBe(layer);
});

test.each(['0', '-4', 'wide', ''])(
  'squares of “%s” are none, and stay in the file',
  async (size) => {
    const diagram = await read(`meguriSquares=${size};`);
    expect(diagram.pages[0]?.things.at(-1)).not.toHaveProperty('squares');
    expect(writeDiagram(diagram, 'drawio')).toContain(`meguriSquares=${size};`);
  },
);
