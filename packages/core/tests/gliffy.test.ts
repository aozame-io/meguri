/** Files of Gliffy: their shapes, texts, lines, groups, layers, pictures and pages, and files that are not as they should be. */
import { describe, expect, test } from 'bun:test';

import { anything, assert, property, dictionary, string } from 'fast-check';

import { drawSvg } from '../src/draw/svg';
import { readDiagram, writeDiagram } from '../src/file/open';
import { readGliffy } from '../src/foreign/gliffy';
import { gliffyStyle } from '../src/foreign/gliffyForms';
import { plain, type Diagram, type Line, type Shape, type Thing } from '../src/model';
import { thingId, thingIds } from './ids';

type Raw = Readonly<Record<string, unknown>>;
const text = (id: number, html: string, more: Raw = {}): Raw => ({
  x: 0,
  y: 0,
  id,
  width: 100,
  height: 20,
  uid: null,
  order: 'auto',
  graphic: { type: 'Text', Text: { valign: 'middle', html, ...more } },
  children: null,
});
const shape = (id: number, x: number, more: Raw = {}, look: Raw = {}): Raw => ({
  x,
  y: 10,
  id,
  width: 100,
  height: 60,
  rotation: 0,
  uid: 'com.gliffy.shape.basic.basic_v1.default.rectangle',
  order: id,
  graphic: {
    type: 'Shape',
    Shape: {
      tid: 'com.gliffy.stencil.rectangle.basic_v1',
      strokeWidth: 2,
      strokeColor: '#333333',
      fillColor: '#ffeecc',
      opacity: 1,
      ...look,
    },
  },
  children: [text(id + 100, `<p style="text-align:left;"><b>Box</b> ${String(id)}</p>`)],
  ...more,
});
const line = (id: number, look: Raw = {}, more: Raw = {}): Raw => ({
  x: 110,
  y: 40,
  id,
  width: 100,
  height: 100,
  uid: 'com.gliffy.shape.basic.basic_v1.default.line',
  order: id,
  constraints: {
    constraints: [],
    startConstraint: {
      type: 'StartPositionConstraint',
      StartPositionConstraint: { nodeId: 1, px: 1, py: 0.5 },
    },
    endConstraint: {
      type: 'EndPositionConstraint',
      EndPositionConstraint: { nodeId: 2, px: 0, py: 0.5 },
    },
  },
  graphic: {
    type: 'Line',
    Line: {
      strokeWidth: 1,
      strokeColor: '#0000ff',
      fillColor: 'none',
      startArrow: 0,
      endArrow: 2,
      ortho: true,
      interpolationType: 'linear',
      controlPath: [
        [0, 0],
        [40, 0],
        [40, 30],
        [90, 30],
      ],
      ...look,
    },
  },
  children: null,
  ...more,
});
const fileOf = (objects: readonly Raw[], stage: Raw = {}, more: Raw = {}): string =>
  JSON.stringify({
    contentType: 'application/gliffy+json',
    version: '1.1',
    metadata: { title: 'Plan', revision: 0 },
    embeddedResources: { index: 0, resources: [] },
    stage: { objects, background: '#FFFFFF', gridOn: true, ...stage },
    ...more,
  });
const find = ({ pages }: Diagram, id: string, page = 0): Thing => {
  const found = pages[page]?.things.find((thing) => thing.id === id);
  if (found === undefined) throw new Error(`no ${id}`);
  return found;
};
const shapeIn = (diagram: Diagram, id: string): Shape => {
  const found = find(diagram, id);
  if (found.kind !== 'shape') throw new Error('no shape');
  return found;
};
const lineIn = (diagram: Diagram, id: string): Line => {
  const found = find(diagram, id);
  if (found.kind !== 'line') throw new Error('no line');
  return found;
};

describe('a drawing', () => {
  test('has its shapes where they are, with their look and their text', async () => {
    const diagram = await readDiagram(
      fileOf([
        shape(1, 10),
        shape(2, 200, { rotation: 45 }, { strokeWidth: 0, opacity: 0.5, dropShadow: true }),
      ]),
    );
    expect(diagram.format).toBe('json');
    expect(diagram.pages.map(({ name }) => name)).toEqual(['Plan']);
    const one = shapeIn(diagram, 'g1');
    expect(one).toMatchObject({
      shape: 'rectangle',
      box: { x: 10, y: 10, width: 100, height: 60 },
      look: { fill: '#ffeecc', stroke: '#333333', strokeWidth: 2 },
      textLook: { align: 'left', valign: 'middle' },
    });
    expect(plain(one.text)).toBe('Box 1');
    expect(one.text[0]).toMatchObject({ bold: true });
    const two = shapeIn(diagram, 'g2');
    expect(two).toMatchObject({ rotation: 45, look: { opacity: 0.5, stroke: undefined } });
    // The text is no thing of its own
    expect(diagram.pages[0]?.things.filter(({ kind }) => kind === 'shape')).toHaveLength(2);
  });
  test('has lines that hold on to the shapes and go the same way', async () => {
    const diagram = await readDiagram(
      fileOf([
        line(
          5,
          { dashStyle: '8.0,2.0', startArrow: 4 },
          { children: [text(6, '<p>yes</p>', { lineTValue: 0.25 })] },
        ),
        shape(1, 10),
        shape(2, 200),
      ]),
    );
    const found = lineIn(diagram, 'g5');
    expect(found.from).toMatchObject({ thing: 'g1' });
    expect(found.to).toMatchObject({ thing: 'g2' });
    expect(found.via).toEqual([
      { x: 150, y: 40 },
      { x: 150, y: 70 },
    ]);
    expect(found.look).toMatchObject({ stroke: '#0000ff', dash: [8, 2] });
    expect(found.end.head).toBe('block');
    expect(found.start.head).toBe('diamond');
    const said = shapeIn(diagram, 'g6');
    expect(said.parent).toBe(thingId('g5'));
    expect(plain(said.text)).toBe('yes');
  });
  test('has lines that hold on to nothing, and curved ones', async () => {
    const free = await readDiagram(
      fileOf([line(5, { interpolationType: 'quadratic', ortho: false }, { constraints: null })]),
    );
    const found = lineIn(free, 'g5');
    expect(found.from).toMatchObject({ point: { x: 110, y: 40 } });
    expect(found.to).toMatchObject({ point: { x: 200, y: 70 } });
    expect(found.via).toHaveLength(2);
  });
  test('has groups with their things in them, and lines that are measured from the group', async () => {
    const group = {
      ...shape(9, 300),
      uid: 'com.gliffy.shape.basic.basic_v1.default.group',
      graphic: null,
      children: [shape(1, 5), shape(2, 200), line(5)],
    };
    const diagram = await readDiagram(fileOf([group]));
    expect(shapeIn(diagram, 'g9')).toMatchObject({ shape: 'group', box: { x: 300 } });
    expect(shapeIn(diagram, 'g1')).toMatchObject({ parent: 'g9', box: { x: 5, y: 10 } });
    expect(lineIn(diagram, 'g5').via[0]).toEqual({ x: 300 + 110 + 40, y: 10 + 40 });
  });
  test('has its layers, in their order', async () => {
    const layers = [
      { guid: 'b', name: 'Upper', order: 1, visible: false, locked: true },
      { guid: 'a', name: 'Lower', order: 0, visible: true },
    ];
    const diagram = await readDiagram(
      fileOf([shape(1, 10, { layerId: 'b' }), shape(2, 200, { layerId: 'a' })], { layers }),
    );
    const found = diagram.pages[0]?.things.filter(({ kind }) => kind === 'layer') ?? [];
    expect(found.map(({ id }) => id).slice(-2)).toEqual(thingIds('layer-a', 'layer-b'));
    expect(find(diagram, 'layer-b')).toMatchObject({ hidden: true, locked: true });
    expect(find(diagram, 'g1').parent).toBe(thingId('layer-b'));
  });
  test('has the pictures that are in the file, and fetches none', async () => {
    const resources = [
      { id: 0, mimeType: 'image/svg+xml', data: '<svg xmlns="http://www.w3.org/2000/svg"/>' },
      { id: 1, mimeType: 'text/html', data: '<script/>' },
    ];
    const svg = (id: number, resource: number): Raw =>
      shape(id, id * 100, {
        children: null,
        graphic: { type: 'Svg', Svg: { embeddedResourceId: resource } },
      });
    const far = shape(3, 300, {
      children: null,
      graphic: { type: 'Image', Image: { url: 'https://example.com/a.png' } },
    });
    const diagram = await readDiagram(
      fileOf([svg(1, 0), svg(2, 1), far], {}, { embeddedResources: { resources } }),
    );
    expect(shapeIn(diagram, 'g1').image).toStartWith('data:image/svg+xml');
    const drawn = drawSvg(diagram);
    expect(drawn.match(/<image/gu)).toHaveLength(1);
    expect(drawn).not.toContain('example.com');
  });
  test('of a newer file has several pages', async () => {
    const pages = [
      { title: 'First', scene: { objects: [shape(1, 10)] } },
      { scene: { objects: [shape(1, 10), shape(2, 200)] } },
    ];
    const file = JSON.stringify({ contentType: 'application/gliffy+json', version: '1.3', pages });
    const diagram = await readDiagram(file);
    expect(diagram.pages.map(({ name }) => name)).toEqual(['First', 'Page-2']);
    expect(find(diagram, 'g2', 1)).toBeDefined();
    const again = await readDiagram(writeDiagram(diagram));
    expect(again.pages[1]?.things).toHaveLength(diagram.pages[1]?.things.length ?? 0);
  });
});

test.each([
  ['com.gliffy.stencil.round_rectangle.basic_v1', 'rounded=1'],
  ['com.gliffy.stencil.start_end.flowchart_v1', 'terminator'],
  ['com.gliffy.stencil.diamond.basic_v1', 'rhombus'],
  ['com.gliffy.shape.flowchart.flowchart_v1.default.document', 'document'],
  ['com.gliffy.stencil.cylinder.basic_v1', 'cylinder3'],
  ['com.gliffy.shape.uml.uml_v2.state_machine.start_state', 'rounded=0'],
  ['com.gliffy.stencil.star.basic_v1', 'star'],
  ['com.gliffy.shape.uml.uml_v1.default.actor', 'umlActor'],
  ['com.gliffy.nobody.knows.this', 'rounded=0'],
])('%s', (name, style) => {
  expect(gliffyStyle(name)).toContain(style);
});

describe('what is not as it should be', () => {
  test('cannot bring words of its own into a style', async () => {
    const bad = shape(
      1,
      10,
      {},
      { fillColor: 'red;image=https://example.com', strokeColor: '#1;x=1' },
    );
    const diagram = await readDiagram(fileOf([bad]));
    expect(shapeIn(diagram, 'g1').look.fill).toBe('#ffffff');
    expect(writeDiagram(diagram, 'drawio')).not.toContain('example.com');
  });
  test('groups without an end are cut off', async () => {
    const deep = Array.from({ length: 3000 }).reduce<Raw>(
      (inner, _, i) => ({ ...shape(i + 1, 1), graphic: null, children: [inner] }),
      shape(0, 1),
    );
    const diagram = await readGliffy({ stage: { objects: [deep] } });
    expect(diagram.pages[0]?.things.length).toBeLessThan(200);
  });
  test('gives a drawing, or a clear no, for any values', async () => {
    await assert(
      property(dictionary(string(), anything()), anything(), async (more, value) => {
        const objects = [{ ...shape(1, 1), ...more }, line(2, more), value, { graphic: value }];
        const diagram = await readGliffy({ stage: { objects, layers: [value] } });
        expect(diagram.pages).toHaveLength(1);
      }),
      { numRuns: 60 },
    );
  });
});
