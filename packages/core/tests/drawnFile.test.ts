/** What a `.drawio` file says of looks that the editor has no field for: read, drawn, and kept in both kinds of files. */
import { expect, test } from 'bun:test';

import { sideOf } from '../src/draw/bodyMarks';
import { drawSvg } from '../src/draw/svg';
import { withText } from '../src/editor/edits';
import { readHtml } from '../src/file/html';
import { writeHtml } from '../src/file/htmlWrite';
import { readDiagram, writeDiagram } from '../src/file/open';
import { plain, richOf, type Diagram, type Line, type Shape } from '../src/model';
import { RULE } from '../src/runs';
import { cells, fileOf, PAIR, vertex } from './samples';

const AT = 'x="0" y="0" width="100" height="40"';
const shape = (style: string, value = 'Hi'): string => fileOf(cells(vertex('s', value, style, AT)));
const line = (style: string): string =>
  fileOf(cells(PAIR.replace('edgeStyle=orthogonalEdgeStyle;', style)));

const pageOf = (diagram: Diagram): Diagram['pages'][number] => {
  const [page] = diagram.pages;
  if (page === undefined) throw new Error('no page');
  return page;
};
const shapeOf = (diagram: Diagram): Shape => {
  const found = pageOf(diagram).things.find((thing) => thing.kind === 'shape');
  if (found?.kind !== 'shape') throw new Error('no shape');
  return found;
};
const lineOf = (diagram: Diagram): Line => {
  const found = pageOf(diagram).things.find((thing) => thing.kind === 'line');
  if (found?.kind !== 'line') throw new Error('no line');
  return found;
};
const drawnFrom = async (file: string): Promise<string> => drawSvg(await readDiagram(file));
/** Out of our own form again, and written anew for diagrams.net from there. */
const anew = async (diagram: Diagram): Promise<Diagram> => {
  const own = await readDiagram(writeDiagram(diagram, 'json'));
  return readDiagram(writeDiagram({ ...own, kept: undefined }, 'drawio'));
};

test('a fill, an edge and a text are seen through each by itself', async () => {
  const file = shape('html=1;fillColor=#ff0000;fillOpacity=30;strokeOpacity=50;textOpacity=0;');
  const diagram = await readDiagram(file);
  const fade = { fill: 0.3, stroke: 0.5, text: 0 };
  expect(shapeOf(diagram).look.fade).toEqual(fade);
  expect(shapeOf(await anew(diagram)).look.fade).toEqual(fade);
  const drawn = drawSvg(diagram);
  expect(drawn).toContain('fill-opacity="0.3"');
  expect(drawn).toContain('stroke-opacity="0.5"');
  expect(drawn).toContain('<g opacity="0"><text');
});
test('what is behind the letters goes by the text, not by the fill', async () => {
  const value = '&lt;span style=&quot;background-color: #ffff00&quot;&gt;x&lt;/span&gt;&lt;hr&gt;y';
  const drawn = await drawnFrom(shape('html=1;fillOpacity=30;strokeOpacity=50;', value));
  expect(drawn).toMatch(/<rect [^>]*fill="#ffff00"\/>/u);
  expect(drawn.match(/stroke-opacity/gu)).toHaveLength(1);
});
test('of a line, the signs at its ends are seen through as the line is', async () => {
  const drawn = await drawnFrom(line('strokeOpacity=30;'));
  expect(drawn.match(/ opacity="0.3"/gu)).toHaveLength(2);
});
test('a text that is not shown is kept, and shown once somebody writes it', async () => {
  const diagram = await readDiagram(shape('html=1;noLabel=1;'));
  expect(drawSvg(diagram)).not.toContain('Hi');
  const again = await anew(diagram);
  expect(shapeOf(again).textLook.unseen).toBe(true);
  expect(shapeOf(again).text).toEqual(richOf('Hi'));
  const page = withText(pageOf(diagram), 's', richOf('Now'));
  const written = { ...diagram, pages: [page] };
  expect(drawSvg(written)).toContain('Now');
  expect(writeDiagram(written, 'drawio')).not.toContain('noLabel');
});
test('dashes grow with the width of the line, unless the file says no', async () => {
  const style = 'html=1;dashed=1;dashPattern=2 4;strokeWidth=3;';
  expect(await drawnFrom(shape(style))).toContain('stroke-dasharray="6 12"');
  const diagram = await readDiagram(shape(`${style}fixDash=1;`));
  expect(drawSvg(diagram)).toContain('stroke-dasharray="2 4"');
  expect(shapeOf(await anew(diagram)).look.dashStays).toBe(true);
});
test('the older word for a thing drawn by hand counts too', async () => {
  expect(shapeOf(await readDiagram(shape('html=1;comic=1;'))).look.sketch).toBeDefined();
  expect(shapeOf(await readDiagram(shape('comic=1;sketch=0;'))).look.sketch).toBeUndefined();
});
test('a line whose way was taken from it is straight, until it gets another', async () => {
  const diagram = await readDiagram(line('edgeStyle=orthogonalEdgeStyle;noEdgeStyle=1;'));
  expect(lineOf(diagram).route).toBe('straight');
  const page = pageOf(diagram);
  const things = page.things.map((thing) =>
    thing.kind === 'line' ? { ...thing, route: 'orthogonal' as const } : thing,
  );
  const written = writeDiagram({ ...diagram, pages: [{ ...page, things }] }, 'drawio');
  expect(written).not.toContain('noEdgeStyle');
  expect(lineOf(await readDiagram(written)).route).toBe('orthogonal');
});
test('a line that leaves at a side or at the top goes on to do that', async () => {
  const leaning = {
    'edgeStyle=elbowEdgeStyle;': 'across',
    'edgeStyle=elbowEdgeStyle;elbow=vertical;': 'down',
    'edgeStyle=entityRelationEdgeStyle;': 'entity',
    'edgeStyle=orthogonalEdgeStyle;': undefined,
  } as const;
  const all = Object.entries(leaning).map(async ([style, leans]) => {
    const diagram = await readDiagram(line(style));
    expect(lineOf(diagram).leans).toBe(leans);
    expect(lineOf(await anew(diagram)).leans).toBe(leans);
  });
  await Promise.all(all);
  // The piece across lies in both, so there is nothing to go down for
  const down = await drawnFrom(line('edgeStyle=elbowEdgeStyle;elbow=vertical;rounded=0;'));
  expect(down).toMatch(/d="M160 70L/u);
  expect(await drawnFrom(line('edgeStyle=elbowEdgeStyle;rounded=0;'))).toContain('d="M160 70');
});
test('each sign at the end of a line is one of its own', async () => {
  const heads = ['classic', 'async', 'openAsync', 'halfCircle', 'circlePlus', 'baseDash'];
  const more = ['doubleBlock', 'box', 'ERzeroToMany'];
  const drawn = await Promise.all(
    [...heads, ...more].map(async (head) => drawnFrom(line(`endArrow=${head};`))),
  );
  expect(new Set(drawn).size).toBe(drawn.length);
});
test('a line break in an attribute is a space, as in every XML file, and one that is written out breaks the text', async () => {
  const diagram = await readDiagram(shape('html=1;', 'One\n\ttwo&#10;three'));
  expect(shapeOf(diagram).text).toEqual(richOf('One two\nthree'));
  const bare = await readDiagram(shape('rounded=0;', 'One\ntwo&#xa;three'));
  expect(shapeOf(bare).text).toEqual(richOf('One two\nthree'));
});

test('a text keeps its rules, its cells and its small letters, also when it is written', async () => {
  const html =
    '<b>User</b><hr>name<br>H<sub>2</sub>O<hr><table><tr><td>a</td><td>b</td></tr></table>';
  const text = readHtml(html);
  expect(plain(text)).toBe(`User\n${RULE}\nname\nH2O\n${RULE}\na\tb`);
  expect(text.find((run) => run.level === 'sub')?.text).toBe('2');
  const written = writeHtml(text);
  expect(written).toEndWith('<table><tr><td>a</td><td>b</td></tr></table>');
  expect(readHtml(written)).toEqual(text);
  [RULE, `${RULE}\n${RULE}`, `a\n${RULE}\n`, `\n${RULE}\n\nb`, `a ${RULE} b`].forEach((one) => {
    expect(plain(readHtml(writeHtml(richOf(one))))).toBe(one);
  });
});
test('letters of HTML have their size, font, color behind and number', () => {
  const said = (html: string): unknown => readHtml(html, 10)[0];
  expect(said('<h1>A</h1>')).toMatchObject({ text: 'A', bold: true, size: 20, above: 13.4 });
  expect(said('<span style="font-size: 9pt">A</span>')).toEqual({ text: 'A', size: 12 });
  expect(said('<span style="font-size: 1.5em">A</span>')).toEqual({ text: 'A', size: 15 });
  expect(said('<font face="Courier New, mono">A</font>')).toEqual({
    text: 'A',
    family: 'Courier New',
  });
  expect(said('<span style="background-color: #ff0">A</span>')).toEqual({
    text: 'A',
    back: '#ff0',
  });
  expect(plain(readHtml('<ol><li>a<ul><li>b</li></ul></li><li>c</li></ol>'))).toBe('a\nb\nc');
  expect(plain(readHtml('&eacute;&alpha;&Omega;&sigmaf;&ne;&nosuch;'))).toBe('éαΩς≠&nosuch;');
});
test('the letters of a run are kept in both kinds of files, and drawn', async () => {
  const value =
    '&lt;span style=&quot;background-color: #ffff00; font-family: Georgia;&quot;&gt;x&lt;/span&gt;&lt;sup&gt;2&lt;/sup&gt;&lt;hr&gt;y';
  const diagram = await readDiagram(shape('html=1;', value));
  const { text } = shapeOf(diagram);
  expect(shapeOf(await anew(diagram)).text).toEqual(text);
  const drawn = drawSvg(diagram);
  expect(drawn).toContain('font-family="Georgia, Arial, sans-serif"');
  expect(drawn).toMatch(/<rect[^>]* fill="#ffff00"/u);
  expect(drawn).toMatch(/<tspan dy="-4.2" [^>]*>2</u);
  expect(drawn).not.toContain(RULE);
});
test('the picture of a label stands beside its text', async () => {
  const image = 'image=data:image/png,iVBORw0KGgo=;';
  const diagram = await readDiagram(shape(`shape=label;html=1;${image}imageAlign=right;`));
  const small = { width: 24, height: 24, align: 'right', valign: 'middle' } as const;
  expect(shapeOf(diagram).small).toEqual(small);
  expect(drawSvg(diagram)).toContain('<image x="69" y="8" width="24" height="24"');
  const again = await anew(diagram);
  expect(shapeOf(again).small).toEqual(small);
  // In another form too, for which diagrams.net has no such picture
  const page = pageOf(diagram);
  const things = page.things.map((thing) =>
    thing.kind === 'shape' ? { ...thing, shape: 'ellipse' } : thing,
  );
  const written = writeDiagram({ ...diagram, pages: [{ ...page, things }] }, 'drawio');
  const round = shapeOf(await readDiagram(written));
  expect([round.shape, round.small]).toEqual(['ellipse', small]);
  expect(shapeOf(await readDiagram(shape(`label;html=1;${image}`))).small?.width).toBe(42);
});
test('double lines and broad arrows are drawn as such, and kept', async () => {
  const double = await readDiagram(line('shape=link;width=6;'));
  expect(lineOf(double).body).toEqual({ as: 'double', width: 6 });
  expect(drawSvg(double)).toContain('d="M160 67L300 67M160 73L300 73"');
  const arrow = await readDiagram(line('shape=flexArrow;fillColor=#00ff00;endSize=5;'));
  expect(lineOf(arrow).body).toEqual({ as: 'arrow', width: 10, start: 20, end: 20 });
  expect(drawSvg(arrow)).toContain(
    'd="M160 65L285 65L285 55L300 70L285 85L285 75L160 75Z" fill="#00ff00"',
  );
  const again = await Promise.all([double, arrow].map(anew));
  expect(again.map((one) => lineOf(one).body)).toEqual([lineOf(double).body, lineOf(arrow).body]);
  expect(again.map((one) => lineOf(one).look.fill)).toEqual([undefined, '#00ff00']);
});
test('the sides of a way keep their distance around its corners', () => {
  const way = [
    { x: 0, y: 0 },
    { x: 10, y: 0 },
    { x: 10, y: 10 },
  ];
  expect(sideOf(way, 2)).toEqual([
    { x: 0, y: -2 },
    { x: 12, y: -2 },
    { x: 12, y: 10 },
  ]);
  expect(sideOf(way, -2)[1]).toEqual({ x: 8, y: 2 });
  expect(
    sideOf(
      [
        { x: 1, y: 1 },
        { x: 1, y: 1 },
      ],
      2,
    ),
  ).toHaveLength(2);
});

test('a text that nobody changed stays as the file has it, also by way of our own form', async () => {
  const value =
    '&lt;h1 class=&quot;x&quot;&gt;A&lt;/h1&gt;&lt;font style=&quot;font-size: 18pt&quot; face=&quot;Georgia&quot;&gt;b&lt;/font&gt;';
  const file = shape('html=1;', value);
  const own = await readDiagram(writeDiagram(await readDiagram(file), 'json'));
  const written = writeDiagram(own, 'drawio');
  ['class=', '18pt', 'face='].forEach((part) => {
    expect(written).toContain(part);
  });
});

test('a line of a text can stand at another side than the others', async () => {
  const text = readHtml(
    '<p style="text-align:center"><b>A</b></p><hr>b<br><br><div align="right">c</div>',
  );
  expect(plain(text)).toBe(`A\n${RULE}\nb\n\nc`);
  expect(text.filter((run) => run.align !== undefined).map((run) => [run.text, run.align])).toEqual(
    [
      ['A', 'center'],
      ['c', 'right'],
    ],
  );
  const again = readHtml(writeHtml(text));
  expect(plain(again)).toBe(plain(text));
  expect(again.at(-1)?.align).toBe('right');
  ['\na', 'a\n', 'a\n\n', '\n', `${RULE}\na`].forEach((one) => {
    expect(plain(readHtml(writeHtml([{ text: one, align: 'right' }])))).toBe(one);
  });
  const value = '&lt;div style=&quot;text-align: center&quot;&gt;x&lt;/div&gt;y';
  const diagram = await readDiagram(shape('html=1;align=left;spacing=0;', value));
  const drawn = drawSvg(diagram);
  expect(drawn).toMatch(/<text x="50" [^>]*text-anchor="middle"/u);
  expect(drawn).toMatch(/<text x="0" [^>]*text-anchor="start"/u);
  expect(shapeOf(await anew(diagram)).text).toEqual(shapeOf(diagram).text);
});
test('gradients from the middle, lanes without a line, and edges of texts are drawn and kept', async () => {
  const radial = await readDiagram(
    shape('html=1;fillColor=#ff0000;gradientColor=#ffffff;gradientDirection=radial;'),
  );
  expect(drawSvg(radial)).toContain('<radialGradient');
  expect(shapeOf(await anew(radial)).look.gradientTo).toBe('radial');
  const [lined, bare] = await Promise.all(
    ['', 'swimlaneLine=0;'].map(async (more) => drawnFrom(shape(`swimlane;html=1;${more}`))),
  );
  expect(lined).toContain('M0 23L100 23"');
  expect(bare).not.toContain('M0 23L100 23"');
  const edged = await readDiagram(shape('html=1;labelBorderColor=#00ff00;'));
  expect(drawSvg(edged)).toContain('fill="none" stroke="#00ff00"');
  expect(shapeOf(await anew(edged)).textLook.edge).toBe('#00ff00');
});
