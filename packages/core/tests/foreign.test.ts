/** The table of a document of Lucidchart, a stencil of Visio, a file of an old Visio, and plain lists. */
import { describe, expect, test } from 'bun:test';

import { DiagramError } from '../src/file/error';
import { readLibrary } from '../src/file/library';
import { readDiagram } from '../src/file/open';
import { readDrawio } from '../src/file/read';
import { plain, type Diagram, type Page, type Thing } from '../src/model';
import { diagramFromText } from '../src/written/fromText';
import { CORNERS, geometry, shapeAt, visioOf } from './visioSamples';

const called = (thing: Thing): string => (thing.kind === 'layer' ? '' : plain(thing.text));
const names = (page: Page | undefined): string[] =>
  (page?.things ?? []).filter(({ kind }) => kind === 'shape').map(called);
/** Each line as the texts of what it joins. */
const joins = (page: Page | undefined): string[] => {
  const byId = new Map(
    (page?.things ?? []).map((thing): [string, string] => [thing.id, called(thing)]),
  );
  return (page?.things ?? []).flatMap((thing) =>
    thing.kind === 'line'
      ? [`${byId.get(thing.from.thing ?? '') ?? '?'}>${byId.get(thing.to.thing ?? '') ?? '?'}`]
      : [],
  );
};
const shapeCalled = ({ pages }: Diagram, name: string): Thing | undefined =>
  pages
    .flatMap(({ things }) => things)
    .find((thing) => thing.kind === 'shape' && called(thing) === name);

describe('Lucidchart', () => {
  const HEAD =
    'Id,Name,Shape Library,Page ID,Contained By,Line Source,Line Destination,Source Arrow,Destination Arrow,Text Area 1,Text Area 2';
  const FILE = [
    HEAD,
    '1,Document,,,,,,,,Shop,',
    '2,Page,,,,,,,,Orders,',
    '3,Page,,,,,,,,Empty,',
    '4,Swim Lane,Flowchart Shapes,2,,,,,,Sales,',
    '5,Process,Flowchart Shapes,2,4:1,,,,,"Take, the order",',
    '6,Decision,Flowchart Shapes,2,4:1,,,,,In stock?,',
    '7,Database,Flowchart Shapes,2,,,,,,Stock,ten',
    '8,Line,,2,,5,6,None,Arrow,,',
    '9,Line,,2,,6,7,Hollow Arrow,None,yes,',
    '10,Line,,2,,6,99,None,Arrow,,',
  ].join('\n');
  test('gives a page for each page, with what is joined', async () => {
    const diagram = await readDiagram(FILE);
    expect(diagram.pages.map(({ name }) => name)).toEqual(['Orders', 'Empty']);
    const [page, empty] = diagram.pages;
    expect(names(page).toSorted()).toEqual(['In stock?', 'Sales', 'Stock\nten', 'Take, the order']);
    expect(names(empty)).toEqual([]);
    expect(joins(page)).toEqual(['Take, the order>In stock?', 'In stock?>Stock\nten']);
    expect(shapeCalled(diagram, 'In stock?')).toMatchObject({ shape: 'rhombus' });
    const lines = page?.things.filter((thing) => thing.kind === 'line') ?? [];
    expect(lines.map(({ start, end }) => [start.head, end.head])).toEqual([
      ['none', 'block'],
      ['block', 'none'],
    ]);
  });
  test('puts what is contained into its box', async () => {
    const diagram = await readDiagram(FILE);
    const box = (name: string) => {
      const thing = shapeCalled(diagram, name);
      if (thing?.kind !== 'shape') throw new Error('no shape');
      return thing;
    };
    const [lane, inside] = [box('Sales'), box('In stock?')];
    expect(inside.parent).toBe(lane.id);
    expect(inside.box.x + inside.box.width).toBeLessThanOrEqual(lane.box.width);
  });
  test('is read with a mark at its beginning, other line ends, and boxes that hold each other', async () => {
    const round = ['1,Process,,p,2,,,,,a,', '2,Process,,p,1,,,,,b,'];
    const text = `\uFEFF${[HEAD, ...round].join('\r\n')}`;
    const diagram = await readDiagram(new Blob([text]));
    expect(names(diagram.pages[0]).toSorted()).toEqual(['a', 'b']);
  });
  test('another table is none of these files', async () => {
    await expect(readDiagram('id,name\n1,a')).rejects.toThrow(DiagramError);
  });
});

describe('Visio', () => {
  test('the shapes of a stencil become shapes of one’s own', async () => {
    const box = shapeAt(5, [1, 1, 2, 1], geometry(CORNERS));
    const file = visioOf({ shapes: '', masters: { 2: box } });
    const [own, ...others] = await readLibrary(file);
    expect(others).toEqual([]);
    expect(own?.name).not.toBe('');
    const drawing = await readDrawio(own?.drawing ?? '');
    expect(drawing.pages[0]?.things.filter(({ kind }) => kind === 'shape')).toHaveLength(1);
  });
  test('a library is still read from a file of its own kind', async () => {
    const xml =
      '<mxGraphModel><root><mxCell id="0"/><mxCell id="1" parent="0"/></root></mxGraphModel>';
    const library = `<mxlibrary>${JSON.stringify([{ xml, w: 1, h: 1, title: 'A' }]).replaceAll('<', '&lt;')}</mxlibrary>`;
    const shapes = await readLibrary(new Blob([library]));
    expect(shapes.map(({ name }) => name)).toEqual(['A']);
    await expect(readLibrary(new Blob(['words']))).rejects.toThrow('not a library');
  });
  test('a file of an old one is told from a damaged one', async () => {
    const old = new Blob([new Uint8Array([0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1])]);
    const thrown: unknown = await readDiagram(old).catch((error: unknown) => error);
    expect(thrown).toBeInstanceOf(DiagramError);
    expect(thrown).toMatchObject({ isTooOld: true, isNewer: false });
  });
});

describe('a plain list', () => {
  const pageOf = (text: string): Page | undefined => diagramFromText(text).pages[0];
  test('is a tree by its steps', () => {
    const page = pageOf('Shop\n  Fruit\n    Apples\n  Tea\nOffice');
    expect(names(page)).toEqual(['Shop', 'Fruit', 'Apples', 'Tea', 'Office']);
    expect(joins(page)).toEqual(['Shop>Fruit', 'Fruit>Apples', 'Shop>Tea']);
  });
  test('with bullets, numbers and tabs, and the same words twice', () => {
    const page = pageOf('- Shop\n\t- Other\n- Office\n\t1. Other');
    expect(names(page)).toEqual(['Shop', 'Other', 'Office', 'Other']);
    expect(joins(page)).toEqual(['Shop>Other', 'Office>Other']);
  });
  test('joins with arrows, with words on them', () => {
    const page = pageOf('a -> b\nb->says->c\nc -> a');
    expect(names(page)).toEqual(['a', 'b', 'c']);
    expect(joins(page)).toEqual(['a>b', 'b>c', 'c>a']);
    const lines = page?.things.filter(({ kind }) => kind === 'line') ?? [];
    expect(lines.map(called)).toEqual(['', 'says', '']);
  });
  test.each([
    'only words',
    'two lines\nof words',
    'flowchrt TD\n  A --> B',
    'classDiagrm\n  class A {\n  }',
    '->',
  ])('%j is none', (text) => {
    expect(() => diagramFromText(text)).toThrow(DiagramError);
  });
});
