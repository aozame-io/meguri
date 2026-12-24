/** The columns that frames are laid out by, what a file keeps of them, and edges that are pulled to them. */
import { expect, test } from 'bun:test';

import { snappedEdges } from '../src/canvas/snapping';
import { columnBoxes, columnsFor, soundColumns } from '../src/columns';
import { withColumns } from '../src/editor/frameColumns';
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
  const given = { ...other, pages: [withColumns(page, ['f'], { gap: 8 })] };
  expect(columnsIn(given)).toEqual({ ...columnsFor(400), gap: 8 });
  expect(columnsIn(await readDiagram(writeDiagram(given, 'drawio')))).toEqual({
    count: 4,
    gap: 8,
    margin: 16,
  });
  expect(withColumns(page, ['f'], undefined).things.at(-1)).toMatchObject({ columns: undefined });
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
