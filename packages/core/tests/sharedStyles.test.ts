/** A style that many cells of a file have is read once, as that is most of the work of opening a large one. */
import { expect, test } from 'bun:test';

import { readDrawio } from '../src/file/read';
import type { Thing } from '../src/model';

const cell = (id: string, style: string, value = ''): string =>
  `<mxCell id="${id}" value="${value}" style="${style}" vertex="1" parent="1"><mxGeometry width="100" height="50" as="geometry"/></mxCell>`;
const line = (id: string, style: string): string =>
  `<mxCell id="${id}" style="${style}" edge="1" parent="1"><mxGeometry relative="1" as="geometry"/></mxCell>`;

async function read(...cells: readonly string[]): Promise<(id: string) => Thing | undefined> {
  const { pages } = await readDrawio(
    `<mxGraphModel><root><mxCell id="0"/><mxCell id="1" parent="0"/>${cells.join('')}</root></mxGraphModel>`,
  );
  return (id) => pages[0]?.things.find((thing) => thing.id === id);
}
const lookOf = (thing: Thing | undefined): unknown =>
  thing === undefined || thing.kind === 'layer' ? undefined : thing.look;

test('cells of one style share what was read of it, and others do not', async () => {
  const at = await read(
    cell('a', 'rounded=1;fillColor=#dae8fc'),
    cell('b', 'rounded=1;fillColor=#dae8fc'),
    cell('c', 'rounded=1;fillColor=#f8cecc'),
  );
  expect(lookOf(at('a'))).toBeDefined();
  expect(lookOf(at('b'))).toBe(lookOf(at('a')));
  expect(lookOf(at('c'))).toMatchObject({ fill: '#f8cecc' });
});

test('a line and a shape of one style are read each in its own way', async () => {
  const at = await read(cell('a', 'fontStyle=1'), line('l', 'fontStyle=1'));
  expect(at('a')).toMatchObject({ kind: 'shape', textLook: { size: 12, bold: true } });
  expect(at('l')).toMatchObject({ kind: 'line', textLook: { size: 11, bold: true, wraps: false } });
});

test('the room that the text of one cell leaves is not that of the next with its style', async () => {
  const style = 'html=1;overflow=fill;';
  const table =
    '&lt;table cellpadding=&quot;9&quot; style=&quot;width:100%;height:100%&quot;&gt;&lt;tr&gt;&lt;td style=&quot;height:100%&quot;&gt;x&lt;/td&gt;&lt;/tr&gt;&lt;/table&gt;';
  const at = await read(cell('a', style, table), cell('b', style, 'x'));
  expect(at('a')).toMatchObject({ textLook: { inset: { left: 11 } } });
  expect(at('b')).toMatchObject({ textLook: { inset: { left: 2 } } });
});
