/** The paper of a page and what lies behind the drawing: how much paper it takes, in files, and in pictures. */
import { describe, expect, test } from 'bun:test';

import { assert, integer, property, record } from 'fast-check';

import { drawSvg } from '../src/draw/svg';
import { readOwn } from '../src/file/ownRead';
import { writeOwn } from '../src/file/ownWrite';
import { readDrawio } from '../src/file/read';
import { writeDrawio } from '../src/file/write';
import type { Diagram, Page } from '../src/model';
import { sheetsUnder, type Backdrop } from '../src/sheet';
import { thingIds } from './ids';
import { vertex } from './samples';

const A4 = { width: 827, height: 1169 };
const DOT = 'data:image/png,iVBORw0KGgo=';
const box = (place: string): string => vertex('a', 'One', '', place);
const HERE = box('x="100" y="100" width="120" height="80"');
const file = (...pages: readonly (readonly [attrs: string, inside: string])[]): string =>
  `<mxfile>${pages
    .map(
      ([attrs, inside], i) =>
        `<diagram id="p${String(i)}" name="P${String(i)}"><mxGraphModel ${attrs}><root><mxCell id="0"/><mxCell id="1" parent="0"/>${inside}</root></mxGraphModel></diagram>`,
    )
    .join('')}</mxfile>`;
const paged = 'page="1" pageScale="1" pageWidth="827" pageHeight="1169"';
const pageIn = ({ pages }: Diagram, at = 0): Page => {
  const page = pages[at];
  if (page === undefined) throw new Error('no page');
  return page;
};
const changed = (diagram: Diagram, change: Partial<Page>, at = 0): Diagram => ({
  ...diagram,
  pages: diagram.pages.map((page, i) => (i === at ? { ...page, ...change } : page)),
});
const both = async (diagram: Diagram): Promise<Page[]> => [
  pageIn(await readDrawio(writeDrawio(diagram))),
  pageIn(readOwn(JSON.parse(writeOwn(diagram)))),
];
const sizeOf = (svg: string): string | undefined =>
  /viewBox="(?<box>[^"]*)"/u.exec(svg)?.groups?.['box'];

describe('the sheets under a drawing', () => {
  const side = { min: -9000, max: 9000 };
  const boxes = record({
    x: integer(side),
    y: integer(side),
    width: integer({ ...side, min: 0 }),
    height: integer({ ...side, min: 0 }),
  });
  test('cover all of it, with none that is not needed, and begin at the edge of one', async () => {
    await assert(
      property(
        boxes,
        record({ width: integer({ min: 50, max: 3000 }), height: integer({ min: 50, max: 3000 }) }),
        (of, paper) => {
          const all = sheetsUnder(paper, of);
          expect(all.x).toBeLessThanOrEqual(of.x);
          expect(all.y).toBeLessThanOrEqual(of.y);
          expect(all.x + all.width).toBeGreaterThanOrEqual(of.x + of.width - 0.01);
          expect(all.y + all.height).toBeGreaterThanOrEqual(of.y + of.height - 0.01);
          expect(of.x - all.x).toBeLessThan(paper.width);
          expect(all.width - (of.x - all.x) - of.width).toBeLessThan(paper.width + 0.01);
          expect(Math.abs(all.x % paper.width)).toBe(0);
          expect(all.width).toBe(all.columns * paper.width);
          expect(all.height).toBe(all.rows * paper.height);
        },
      ),
    );
  });
  test('what only touches the next sheet does not take it', () => {
    expect(sheetsUnder(A4, { x: 0, y: 0, ...A4 })).toMatchObject({ columns: 1, rows: 1 });
    expect(sheetsUnder(A4, { x: 0, y: 0, width: 828, height: 10 })).toMatchObject({ columns: 2 });
    expect(sheetsUnder(A4, { x: -1, y: 0, width: 1, height: 1 })).toMatchObject({
      x: -827,
      columns: 1,
    });
  });
});

describe('in files', () => {
  test('the paper of a file is shown when the file shows it', async () => {
    const read = async (attrs: string): Promise<Page['paper']> =>
      pageIn(await readDrawio(file([attrs, HERE]))).paper;
    expect(await read(paged)).toEqual(A4);
    expect(await read(paged.replace('pageScale="1"', 'pageScale="2"'))).toEqual({
      width: 1654,
      height: 2338,
    });
    expect(await read(paged.replace('page="1"', 'page="0"'))).toBeUndefined();
    expect(await read('')).toBeUndefined();
    expect(await read('page="1" pageWidth="0" pageHeight="wide"')).toEqual({
      width: 50,
      height: 1169,
    });
  });
  test('paper is put on, changed, and taken away in both kinds of files', async () => {
    const diagram = await readDrawio(file([paged, HERE]));
    const wide = { width: 1169, height: 827 };
    const [drawio, own] = await both(changed(diagram, { paper: wide }));
    expect([drawio?.paper, own?.paper]).toEqual([wide, wide]);
    const without = await both(changed(diagram, { paper: undefined }));
    expect(without.map(({ paper }) => paper)).toEqual([undefined, undefined]);
  });
  test('a file that nobody changed keeps what it says of its paper, also what is not understood', async () => {
    const odd = `page="1" pageScale="1.5" pageWidth="850" pageHeight="1100" backgroundImage="{&quot;src&quot;:&quot;https://example.com/a.png&quot;,&quot;width&quot;:1,&quot;height&quot;:1}"`;
    const text = writeDrawio(await readDrawio(file([odd, HERE])));
    expect(text).toContain('pageScale="1.5" pageWidth="850" pageHeight="1100"');
    expect(text).toContain('https://example.com/a.png');
  });
  test('the paper of a slide is the slide', async () => {
    const diagram = await readDrawio(file([paged, HERE]));
    const slide = { width: 1280, height: 720 };
    const [drawio] = await both(changed(diagram, { slide, paper: undefined }));
    expect([drawio?.slide, drawio?.paper]).toEqual([slide, undefined]);
  });
  test.each<[string, Backdrop]>([
    ['a picture', { image: DOT, box: { x: 10, y: -20, width: 300, height: 200 } }],
    ['another page', { page: 'p1' }],
  ])('%s behind the drawing', async (_, backdrop) => {
    const diagram = await readDrawio(file(['', HERE], ['', HERE]));
    const put = changed(diagram, { backdrop });
    const pages = await both(put);
    expect(pages.map((page) => page.backdrop)).toEqual([backdrop, backdrop]);
    const gone = changed(await readDrawio(writeDrawio(put)), { backdrop: undefined });
    expect(writeDrawio(gone)).not.toContain('backgroundImage');
  });
  test.each([
    ['not JSON', '{'],
    ['a number', '4'],
    ['nothing', 'null'],
    ['from another server', '{"src":"https://example.com/a.png","width":10,"height":10}'],
    ['without a size', `{"src":"${DOT}"}`],
    ['with a script for a picture', '{"src":"javascript:alert(1)","width":10,"height":10}'],
    ['with something else for a picture', '{"src":["data:image/png,a"],"width":10,"height":10}'],
  ])('a background that is %s is none', async (_, value) => {
    const attrs = `backgroundImage="${value.replaceAll('"', '&quot;')}"`;
    const diagram = await readDrawio(file([attrs, HERE]));
    expect(pageIn(diagram).backdrop).toBeUndefined();
    expect(drawSvg(diagram)).not.toContain('<image');
  });
});

describe('in pictures', () => {
  test('all the sheets are drawn when they are asked for', async () => {
    const diagram = await readDrawio(file([paged, box('x="800" y="100" width="120" height="80"')]));
    expect(sizeOf(drawSvg(diagram))).toBe('790 90 140 100');
    expect(sizeOf(drawSvg(diagram, { sheets: true }))).toBe('0 0 1654 1169');
    const bare = changed(diagram, { paper: undefined });
    expect(sizeOf(drawSvg(bare, { sheets: true }))).toBe('790 90 140 100');
    // On an empty page there is one sheet
    expect(sizeOf(drawSvg(changed(diagram, { things: [] }), { sheets: true }))).toBe(
      '0 0 827 1169',
    );
  });
  test('a picture lies behind the things, and the drawing is as large as both', async () => {
    const diagram = await readDrawio(file(['', HERE]));
    const backdrop = { image: DOT, box: { x: 0, y: 0, width: 500, height: 400 } };
    const svg = drawSvg(changed(diagram, { backdrop }));
    expect(svg.indexOf('<image')).toBeGreaterThan(0);
    expect(svg.indexOf('<image')).toBeLessThan(svg.indexOf('One'));
    expect(sizeOf(svg)).toBe('-10 -10 520 420');
    expect(drawSvg(changed(diagram, { backdrop }), { only: thingIds('a') })).not.toContain(
      '<image',
    );
  });
  test('another page lies behind this one, but not what is behind that', async () => {
    const other = vertex('b', 'Frame', '', 'x="0" y="0" width="600" height="300"');
    const diagram = await readDrawio(file(['', HERE], ['', other]));
    const around = changed(
      changed(diagram, { backdrop: { page: 'p1' } }),
      { backdrop: { page: 'p0' } },
      1,
    );
    const svg = drawSvg(around);
    expect(svg.indexOf('Frame')).toBeLessThan(svg.indexOf('One'));
    expect(svg.match(/Frame|One/gu)).toEqual(['Frame', 'One']);
    expect(sizeOf(svg)).toBe('-10 -10 620 320');
  });
  test.each(['p0', 'gone'])('page %s cannot be behind this one', async (page) => {
    const diagram = await readDrawio(file(['', HERE]));
    expect(drawSvg(changed(diagram, { backdrop: { page } }))).toBe(drawSvg(diagram));
  });
});
