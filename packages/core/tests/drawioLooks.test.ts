/** How files of draw.io look: colors that are said by a word, and the ways that their lines take. */
import { describe, expect, test } from 'bun:test';

import { sceneOf } from '../src/draw/scene';
import { guessed } from '../src/draw/text';
import { readDiagram } from '../src/file/open';
import { writeDrawio } from '../src/file/write';
import type { Page } from '../src/model';
import { fainter } from '../src/shapes/passing';
import { thingId } from './ids';

const DRAWN = { measure: guessed, live: false } as const;
type Box = readonly [x: number, y: number, width: number, height: number];
const shape = (id: string, style: string, [x, y, width, height]: Box, parent = '1'): string =>
  `<mxCell id="${id}" style="${style}" vertex="1" parent="${parent}"><mxGeometry x="${x}" y="${y}" width="${width}" height="${height}" as="geometry"/></mxCell>`;
const line = (style: string, via: readonly (readonly [number, number])[] = []): string =>
  `<mxCell id="l" style="${style}" edge="1" parent="1" source="a" target="b"><mxGeometry relative="1" as="geometry"><Array as="points">${via.map(([x, y]) => `<mxPoint x="${x}" y="${y}"/>`).join('')}</Array></mxGeometry></mxCell>`;
const fileOf = (cells: readonly string[]): string =>
  `<mxGraphModel><root><mxCell id="0"/><mxCell id="1" parent="0"/>${cells.join('')}</root></mxGraphModel>`;
async function pageOf(cells: readonly string[]): Promise<Page> {
  const { pages } = await readDiagram(fileOf(cells));
  const [page] = pages;
  if (page === undefined) throw new Error('No page');
  return page;
}

describe('colors said by a word', () => {
  const looked = async (cells: readonly string[], id: string) => {
    const thing = fainter(await pageOf(cells), undefined).find((one) => one.id === id);
    return thing?.kind === 'shape' ? thing : undefined;
  };
  const OUTER = shape(
    'o',
    'swimlane;fillColor=#d5e8d4;strokeColor=#82b366;fontColor=#112233;',
    [0, 0, 200, 200],
  );
  test('that of what it lies in, however deep', async () => {
    const all = 'fillColor=inherit;strokeColor=inherit;fontColor=inherit;';
    const inner = await looked(
      [OUTER, shape('m', all, [0, 30, 100, 100], 'o'), shape('i', all, [0, 0, 40, 40], 'm')],
      'i',
    );
    expect(inner?.look).toMatchObject({ fill: '#d5e8d4', stroke: '#82b366' });
    expect(inner?.textLook.color).toBe('#112233');
  });
  test('that of the lane around it', async () => {
    const own = 'fillColor=swimlane;';
    const group = shape('g', 'fillColor=#ffffff;', [0, 30, 100, 100], 'o');
    const inner = await looked([OUTER, group, shape('i', own, [0, 0, 40, 40], 'g')], 'i');
    expect(inner?.look.fill).toBe('#d5e8d4');
  });
  test('another one of its own, and none where the words lead in a circle', async () => {
    const own = await looked(
      [shape('i', 'fillColor=strokeColor;strokeColor=#82b366;', [0, 0, 40, 40])],
      'i',
    );
    expect(own?.look.fill).toBe('#82b366');
    const circle = shape('i', 'fillColor=strokeColor;strokeColor=fillColor;', [0, 0, 40, 40]);
    const none = await looked([circle], 'i');
    expect(none?.look.fill).toBeUndefined();
  });
  test('stay words in the file', async () => {
    const style = 'fillColor=strokeColor;strokeColor=inherit;';
    const file = fileOf([OUTER, shape('i', style, [0, 0, 40, 40], 'o')]);
    expect(writeDrawio(await readDiagram(file))).toContain(style);
  });
});

describe('the way of a line', () => {
  const wayOf = async (cells: readonly string[]) =>
    sceneOf(await pageOf(cells), DRAWN)
      .lines.get(thingId('l'))
      ?.points.map(({ x, y }) => [Math.round(x), Math.round(y)]);
  const [A, B] = [shape('a', '', [0, 0, 100, 100]), shape('b', '', [200, 40, 100, 100])];
  const DOWN = 'edgeStyle=elbowEdgeStyle;elbow=vertical;';
  test('one that turns once goes straight through what the two share', async () => {
    expect(await wayOf([A, B, line(DOWN)])).toEqual([
      [100, 70],
      [200, 70],
    ]);
  });
  test('its bend says where the piece in the middle lies', async () => {
    expect(await wayOf([A, B, line(DOWN, [[150, 200]])])).toEqual([
      [50, 100],
      [50, 200],
      [250, 200],
      [250, 140],
    ]);
    expect(await wayOf([A, B, line(DOWN, [[150, 20]])])).toEqual([
      [100, 20],
      [250, 20],
      [250, 40],
    ]);
  });
  test('a line goes level to a bar that is only left squarely', async () => {
    const bar = shape('a', 'perimeter=orthogonalPerimeter;', [0, 0, 10, 300]);
    expect(await wayOf([bar, B, line('entryX=0;entryY=0;')])).toEqual([
      [10, 40],
      [200, 40],
    ]);
  });
  test('and to a bend beside a shape', async () => {
    expect(await wayOf([A, B, line('edgeStyle=orthogonalEdgeStyle;', [[150, 80]])])).toEqual([
      [100, 80],
      [200, 80],
    ]);
  });
});
