/** PNG files without a browser. There is no `document` in this file on purpose. */
import { expect, test } from 'bun:test';

import { archiveOf, drawExports, drawPng, readDiagram } from '../src/index';
import { resvg } from '../src/server/resvg';
import { thingId } from './ids';
import { cells, fileOf, vertex } from './samples';

const inside = [
  vertex('a', 'One', 'fillColor=#ff0000;', 'x="0" y="0" width="100" height="50"'),
  vertex('b', '日本語', 'ellipse;', 'x="200" y="0" width="100" height="50"'),
];
const drawing = await readDiagram(new Blob([fileOf(cells(inside.join('')))]));
/** Its width and height, as they are at the start of a PNG file. */
async function sizeOf(file: Blob): Promise<[number, number]> {
  const view = new DataView(await file.arrayBuffer());
  expect(view.getUint32(0)).toBe(0x89_50_4e_47);
  return [view.getUint32(16), view.getUint32(20)];
}

test('a picture has two pixels for each one of the drawing, or as many as asked', async () => {
  const painter = await resvg();
  const picture = await drawPng(drawing, { margin: 10, painter });
  expect(picture.type).toBe('image/png');
  expect(await sizeOf(picture)).toEqual([640, 140]);
  expect(await sizeOf(await drawPng(drawing, { margin: 10, scale: 0.5, painter }))).toEqual([
    160, 35,
  ]);
});
test('it can carry the drawing', async () => {
  const picture = await drawPng(drawing, { embed: true, painter: await resvg() });
  const { pages } = await readDiagram(picture);
  expect(pages[0]?.things.map(({ id }) => id)).toContain(thingId('b'));
});
test('without the fonts of the computer there are no letters, but the shapes', async () => {
  const plain = await drawPng(drawing, { painter: await resvg({ systemFonts: false }) });
  const other = await drawPng(
    { ...drawing, pages: drawing.pages.map((page) => ({ ...page, things: [] })) },
    { painter: await resvg() },
  );
  expect(plain.size).toBeGreaterThan(other.size);
});
test('without a browser and a painter it says what is missing', async () => {
  await expect(drawPng(drawing)).rejects.toThrow('meguri/resvg');
});
test('the exports of shapes too', async () => {
  const shape = vertex('a', '図', 'meguriExport=png 1;', 'x="0" y="0" width="100" height="50"');
  const files = await drawExports(await readDiagram(new Blob([fileOf(cells(shape))])), {
    painter: await resvg(),
  });
  expect(files.map(({ name }) => name)).toEqual(['図.png']);
  const { size } = await archiveOf(files);
  expect(size).toBeGreaterThan(200);
});
