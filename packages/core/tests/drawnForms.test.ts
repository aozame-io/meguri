/** Tables in texts, light on glass, and forms that a `.drawio` file asks for by a name that is not in our list. */
import { expect, test } from 'bun:test';

import { drawSvg } from '../src/draw/svg';
import { readHtml } from '../src/file/html';
import { readDiagram, writeDiagram } from '../src/file/open';
import { plain, type Diagram, type Shape } from '../src/model';
import { FILE_FORMS } from '../src/shapes/fileForms';
import { cells, fileOf, vertex } from './samples';

const AT = 'x="0" y="0" width="100" height="40"';
const shape = (style: string, value = 'Hi'): string => fileOf(cells(vertex('s', value, style, AT)));
const shapeOf = (diagram: Diagram): Shape => {
  const found = diagram.pages[0]?.things.find((thing) => thing.kind === 'shape');
  if (found?.kind !== 'shape') throw new Error('no shape');
  return found;
};
const drawnFrom = async (file: string): Promise<string> => drawSvg(await readDiagram(file));
/** Out of our own form again, and written anew for diagrams.net from there. */
const anew = async (diagram: Diagram): Promise<Diagram> => {
  const own = await readDiagram(writeDiagram(diagram, 'json'));
  return readDiagram(writeDiagram({ ...own, kept: undefined }, 'drawio'));
};

test('the cells of a table are in columns, whatever is in them', async () => {
  const read = (html: string): string => plain(readHtml(html));
  const table =
    '<table><tbody><tr> <th>Name</th> <th>No</th></tr><tr><td><div>Long name</div></td><td><p>1</p></td></tr></tbody></table>';
  expect(read(`Top${table}end`)).toBe('Top\nName\tNo\nLong name\t1\nend');
  expect(read('<table><tr><td></td><td>2</td></tr><tr><td>1</td><td></td></tr></table>x')).toBe(
    '\t2\n1\t\nx',
  );
  expect(read('<table><tr><td>a</td></tr><tr><td></td><td>b</td></tr></table>')).toBe('a\n\tb');
  expect(readHtml(table)[0]).toEqual({ text: 'Name', bold: true });
  const file = shape('html=1;align=left;', table.replaceAll('<', '&lt;').replaceAll('>', '&gt;'));
  const diagram = await readDiagram(file);
  const lefts = (drawn: string, cell: string): string | undefined =>
    new RegExp(`<text x="([^"]*)"[^>]*><tspan[^>]*>${cell}<`, 'u').exec(drawn)?.[1];
  const drawn = drawSvg(diagram);
  expect(lefts(drawn, 'No')).toBeDefined();
  expect(lefts(drawn, 'No')).toBe(lefts(drawn, '1'));
  expect(lefts(drawn, 'Name')).toBe(lefts(drawn, 'Long name'));
  expect(shapeOf(await anew(diagram)).text).toEqual(shapeOf(diagram).text);
});
test('a shape of a name that the list does not offer has its form', async () => {
  const rectangle = await drawnFrom(shape('shape=nobodyknows;'));
  const names = [...FILE_FORMS.keys()];
  const drawn = await Promise.all(names.map((name) => drawnFrom(shape(`shape=${name};`))));
  for (const [i, one] of drawn.entries()) {
    expect([names[i], one === rectangle]).toEqual([names[i], false]);
    expect(one).not.toContain('NaN');
  }
  const words = 'shape=mxgraph.basic.pie;startAngle=0.1;endAngle=0.4;';
  expect(await drawnFrom(shape(words))).not.toBe(
    await drawnFrom(shape('shape=mxgraph.basic.pie;')),
  );
  const across = await readDiagram(shape('shape=lineEllipse;line=vertical;'));
  expect(shapeOf(await anew(across)).params).toEqual(shapeOf(across).params);
  expect(writeDiagram({ ...across, kept: undefined }, 'drawio')).toContain('line=vertical');
});
test('light falls on a shape with glass, and only where it has a fill', async () => {
  expect(await drawnFrom(shape('glass=1;fillColor=#0000ff;'))).toContain('url(#meguri-shine)');
  expect(await drawnFrom(shape('glass=1;fillColor=none;'))).not.toContain('meguri-shine');
  expect(await drawnFrom(shape('glass=0;fillColor=#0000ff;'))).not.toContain('meguri-shine');
});
