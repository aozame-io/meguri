/** The part of the panel for the paper of the page and what lies behind it, and the window for printing on that paper. */
import { afterEach, beforeEach, describe, expect, test } from 'bun:test';

import { flush, setupDom } from '../../../tests/dom';
import { all, one } from '../../../tests/stage';
import { readDrawio } from '../../core/src/file/read';
import type { Diagram, Page } from '../../core/src/model';
import { cells, fileOf, vertex } from '../../core/tests/samples';
import { laidFor, pageForPrint, printed, printedOn } from '../src/printing';
import { laidAs, svgSize } from '../src/sheets';
import { canvas, clear, click, key, open, type Opened } from './editorStage';

setupDom();
const PART = 'Paper and background';
const A4 = { width: 827, height: 1169 };
const DOT = 'data:image/png,iVBORw0KGgo=';
const wide = cells(vertex('a', 'One', '', 'x="100" y="100" width="1000" height="80"'));
const small = cells(vertex('b', 'Two', '', 'x="0" y="0" width="120" height="80"'));
let two: Diagram;
beforeEach(async () => {
  two = await readDrawio(fileOf(wide, small));
});
afterEach(clear);

const withPage = (diagram: Diagram, change: Partial<Page>): Diagram => ({
  ...diagram,
  pages: diagram.pages.map((page, i) => (i === 0 ? { ...page, ...change } : page)),
});
const start = (change: Partial<Page> = {}): Promise<Opened> =>
  open({ defaultDiagram: withPage(two, change) });
const pageOf = (opened: Opened): Page => {
  const [page] = opened.now().pages;
  if (page === undefined) throw new Error('no page');
  return page;
};
const fieldOf = (
  label: string,
  within = `section[aria-label="${PART}"]`,
): HTMLInputElement | HTMLSelectElement => {
  const field = all(`${within} label`)
    .find((row) => row.textContent.startsWith(label))
    ?.querySelector<HTMLInputElement | HTMLSelectElement>('input, select');
  if (field === undefined || field === null) throw new Error(`no field ${label}`);
  return field;
};
const change = async (label: string, value: string, within?: string): Promise<void> => {
  const field = fieldOf(label, within);
  field.value = value;
  field.dispatchEvent(new Event('input', { bubbles: true }));
  field.dispatchEvent(new Event('change', { bubbles: true }));
  await flush();
};
const offered = (label: string, within?: string): string[] =>
  [...fieldOf(label, within).querySelectorAll('option')].map(({ textContent }) => textContent);

describe('paper', () => {
  test('a page has none at first, and gets the sheets that are chosen, in one step', async () => {
    const editor = await start();
    expect(fieldOf('Paper').value).toBe('none');
    expect(all('[data-part="sheets"]')).toHaveLength(0);
    await change('Paper', 'A4');
    expect(pageOf(editor).paper).toEqual(A4);
    expect(editor.edits()).toBe(1);
    expect(one('[data-part="sheets"]')).toBeDefined();
    expect(one('[data-part="sheet-cuts"]')).toBeDefined();
    canvas().focus();
    await key('z', { ctrlKey: true });
    expect(pageOf(editor).paper).toBeUndefined();
  });
  test('it is turned, and another one that is chosen then lies the same way', async () => {
    const editor = await start({ paper: A4 });
    await click('Turn the sheet');
    expect(pageOf(editor).paper).toEqual({ width: 1169, height: 827 });
    expect(fieldOf('Paper').value).toBe('A4');
    await change('Paper', 'Letter');
    expect(pageOf(editor).paper).toEqual({ width: 1100, height: 850 });
    await change('Paper', 'none');
    expect(pageOf(editor).paper).toBeUndefined();
  });
  test('a size of its own is typed in millimetres', async () => {
    const editor = await start({ paper: A4 });
    expect(fieldOf('Width of the sheet').value).toBe('210');
    await change('Width of the sheet', '254');
    expect(pageOf(editor).paper).toEqual({ width: 1000, height: 1169 });
    expect(fieldOf('Paper').value).toBe('other');
    expect(offered('Paper')).toContain('Another size');
  });
  test('a slide has its own size, and no such part', async () => {
    await start({ slide: { width: 1280, height: 720 } });
    expect(all(`section[aria-label="${PART}"]`)).toHaveLength(0);
  });
});

describe('what lies behind', () => {
  test('another page is chosen by its name, never the page itself', async () => {
    const editor = await start();
    expect(offered('Behind the drawing')).toEqual(['Nothing', 'Page 2']);
    await change('Behind the drawing', 'page p1');
    expect(pageOf(editor).backdrop).toEqual({ page: 'p1' });
    await change('Behind the drawing', 'none');
    expect(pageOf(editor).backdrop).toBeUndefined();
  });
  test('a picture is moved, and keeps its form when it gets wider', async () => {
    const box = { x: 0, y: 0, width: 400, height: 200 };
    const editor = await start({ backdrop: { image: DOT, box } });
    expect(fieldOf('Behind the drawing').value).toBe('picture');
    await change('Width of the picture', '600');
    await change('X', '-50');
    expect(pageOf(editor).backdrop).toEqual({
      image: DOT,
      box: { x: -50, y: 0, width: 600, height: 300 },
    });
  });
  test('a picture from a file is as wide as the sheet; another kind of file changes nothing', async () => {
    HTMLImageElement.prototype.decode = () => Promise.resolve();
    const size = (name: string, value: number): unknown =>
      Object.defineProperty(HTMLImageElement.prototype, name, { configurable: true, value });
    size('naturalWidth', 200);
    size('naturalHeight', 100);
    const editor = await start({ paper: { width: 800, height: 1000 } });
    const input = one(`section[aria-label="${PART}"] input[type="file"]`);
    const give = async (file: File): Promise<void> => {
      Object.defineProperty(input, 'files', { configurable: true, value: [file] });
      input.dispatchEvent(new Event('change', { bubbles: true }));
      await Bun.sleep(20);
      await flush();
    };
    await give(new File(['words'], 'a.txt', { type: 'text/plain' }));
    expect(pageOf(editor).backdrop).toBeUndefined();
    await give(new File(['dot'], 'a.png', { type: 'image/png' }));
    const { backdrop } = pageOf(editor);
    expect(backdrop).toMatchObject({ box: { x: 0, y: 0, width: 800, height: 400 } });
    expect(backdrop !== undefined && 'image' in backdrop && backdrop.image).toStartWith(
      'data:image/png',
    );
  });
});

describe('printing', () => {
  test('a page is printed on its own paper, unless another is asked for', () => {
    const diagram = withPage(two, { paper: A4 });
    const paper = {
      paper: 'A3',
      turned: 'auto',
      fit: 'one',
      across: 1,
      percent: 100,
      margin: 0,
    } as const;
    expect(printedOn(diagram, 0, {})).toBe('its');
    expect(printedOn(diagram, 1, {})).toBe('own');
    expect(printedOn(diagram, 0, { own: true })).toBe('own');
    expect(printedOn(diagram, 0, { paper })).toBe('other');
    const slide = { width: 1280, height: 720 };
    expect(printedOn(withPage(diagram, { slide }), 0, {})).toBe('own');
  });
  test('the sheets are those of the page, in their real size', () => {
    const svg = pageForPrint(withPage(two, { paper: A4 }), 0, 'its', {});
    const laid = laidFor(svg, A4, 'its', undefined);
    expect(laid).toMatchObject({ columns: 2, rows: 1, left: 0, top: 0, margin: 0 });
    expect(laid?.width).toBeCloseTo(210, 0);
    expect(laid?.height).toBeCloseTo(297, 0);
    expect(svgSize(svg)).toEqual([1654, 1169]);
    expect(laidFor(svg, A4, 'own', undefined)).toBeUndefined();
    expect(laidAs([827, 1200], A4)).toMatchObject({ columns: 1, rows: 2 });
  });
  test('a page with paper and one without go into the same file', () => {
    const count = (text: string): number => text.split('<svg').length - 1;
    const diagram = withPage(two, { paper: A4 });
    expect(count(printed(diagram, 'plan'))).toBeGreaterThanOrEqual(2);
    expect(printed(diagram, 'plan')).toMatch(/size:\s*210\.\d+mm 296\.\d+mm/u);
    expect(printed(diagram, 'plan', {}, { own: true })).not.toContain('210.');
  });
});
