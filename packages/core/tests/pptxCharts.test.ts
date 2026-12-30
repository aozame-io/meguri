/** Charts in a PowerPoint file: charts there too, with a workbook to edit their numbers in. */
import { describe, expect, test } from 'bun:test';

import type { ThingId } from '../src/brands';
import { SAMPLE_CHART, type Chart } from '../src/chart';
import { freshShape } from '../src/editor/newShapes';
import { elementsOf, parseXml, textIn, type XmlElement } from '../src/file/xml';
import { newDiagram, newPage, richOf, type Diagram, type Shape } from '../src/model';
import { columnName } from '../src/pptx/workbook';
import { readZip } from '../src/visio/zip';
import { thingId } from './ids';
import { deck, forest, painter, px } from './pptxDeck';
import { called, every, expectSound, linesIn, only, opened, slideOf } from './pptxFile';

const put = (id: ThingId, layer: string, more: Partial<Shape>): Shape => ({
  ...freshShape('chart', thingId(layer), { x: 100, y: 50, width: 400, height: 300 }),
  id,
  name: id,
  ...more,
});
const withChart = (more: Partial<Shape> = {}): Diagram =>
  deck((layer) => [put(thingId('c'), layer, more)]);
const chartOf = async (more: Partial<Shape> = {}): Promise<XmlElement> => {
  const { xml } = await opened(withChart(more));
  return xml('ppt/charts/chart1.xml');
};
const value = (of: XmlElement, name: string): string | undefined => only(of, name).attrs['val'];
const kindOf = (file: XmlElement): string | undefined =>
  elementsOf(only(file, 'c:plotArea')).find(({ name }) => name.endsWith('Chart'))?.name;

test('is a chart at the place of the shape', async () => {
  const file = await opened(withChart());
  await expectSound(file);
  const frame = called(await file.xml('ppt/slides/slide1.xml'), 'c');
  expect(px(only(frame, 'a:off').attrs['x'])).toBe(100);
  expect(px(only(frame, 'a:ext').attrs['cx'])).toBe(400);
  const relations = await file.relations('ppt/slides/slide1.xml');
  const link = relations.get(only(frame, 'c:chart').attrs['r:id'] ?? '');
  expect(link).toMatchObject({ kind: 'chart', target: '../charts/chart1.xml' });
});

describe('the kinds', () => {
  test.each([
    ['column', 'c:barChart'],
    ['bar', 'c:barChart'],
    ['line', 'c:lineChart'],
    ['pie', 'c:pieChart'],
  ] as const)('%s', async (as, name) => {
    const file = await chartOf({ chart: { ...SAMPLE_CHART, as } });
    expect(kindOf(file)).toBe(name);
    // A circle shows one series, and has no axes
    expect(every(file, 'c:ser')).toHaveLength(as === 'pie' ? 1 : 2);
    expect(every(file, 'c:valAx')).toHaveLength(as === 'pie' ? 0 : 1);
    expect(every(file, 'c:dPt')).toHaveLength(as === 'pie' ? 4 : 0);
  });
  test('bars lie, with the first at the top', async () => {
    const file = await chartOf({ chart: { ...SAMPLE_CHART, as: 'bar' } });
    expect(value(file, 'c:barDir')).toBe('bar');
    expect(value(only(file, 'c:catAx'), 'c:orientation')).toBe('maxMin');
    expect(value(only(file, 'c:valAx'), 'c:crosses')).toBe('max');
  });
  test('on each other', async () => {
    const file = await chartOf({ chart: { ...SAMPLE_CHART, stacked: true } });
    expect([value(file, 'c:grouping'), value(file, 'c:overlap')]).toEqual(['stacked', '100']);
  });
  test('with numbers, or parts of a hundred', async () => {
    const shown = async (as: Chart['as']) => {
      const file = await chartOf({ chart: { ...SAMPLE_CHART, as, numbers: true } });
      const last = (name: string) => every(file, name).at(-1)?.attrs['val'];
      return [last('c:showVal'), last('c:showPercent')];
    };
    expect(await shown('column')).toEqual(['1', '0']);
    expect(await shown('pie')).toEqual(['0', '1']);
  });
  test('numbers that stand on a color can be read on it, and small parts have none', async () => {
    const chart: Chart = {
      as: 'pie',
      series: ['a'],
      rows: [50, 49, 1].map((part) => ({ label: '', values: [part] })),
      numbers: true,
      colors: ['#000000', '#ffffff', '#000000'],
    };
    const labels = every(await chartOf({ chart }), 'c:dLbl');
    expect(labels.map((one) => every(one, 'a:srgbClr').map(({ attrs }) => attrs['val']))).toEqual([
      ['FFFFFF'],
      ['000000'],
      [],
    ]);
    expect(labels.map((one) => every(one, 'c:delete').length)).toEqual([0, 0, 1]);
  });
});

test('the numbers are in the chart and in its workbook', async () => {
  const chart: Chart = {
    as: 'line',
    series: ['A & B', '売上'],
    rows: [
      { label: 'one', values: [1.5, undefined] },
      { label: 'two', values: [-2, 3] },
    ],
  };
  const { zip, xml } = await opened(withChart({ chart }));
  const file = await xml('ppt/charts/chart1.xml');
  const [first, second] = every(file, 'c:ser');
  if (first === undefined || second === undefined) throw new Error('two series');
  expect(every(first, 'c:v').map(textIn)).toEqual(['A & B', 'one', 'two', '1.5', '-2']);
  // A number that is missing has no point, and keeps its place
  expect(every(only(second, 'c:val'), 'c:pt').map(({ attrs }) => attrs['idx'])).toEqual(['1']);
  expect(every(second, 'c:f').map(textIn)).toEqual([
    'Sheet1!$C$1',
    'Sheet1!$A$2:$A$3',
    'Sheet1!$C$2:$C$3',
  ]);
  const bytes = await zip.read('ppt/embeddings/Workbook1.xlsx');
  if (bytes === undefined) throw new Error('no workbook');
  const sheet = await readZip(bytes).read('xl/worksheets/sheet1.xml');
  const cells = every(parseXml(new TextDecoder().decode(sheet)), 'c');
  expect(Object.fromEntries(cells.map((cell) => [cell.attrs['r'], textIn(cell)]))).toEqual({
    B1: 'A & B',
    C1: '売上',
    A2: 'one',
    B2: '1.5',
    A3: 'two',
    B3: '-2',
    C3: '3',
  });
});
test('columns are named as in Excel', () => {
  expect([0, 25, 26, 27, 51, 52, 701, 702].map(columnName)).toEqual([
    'A',
    'Z',
    'AA',
    'AB',
    'AZ',
    'BA',
    'ZZ',
    'AAA',
  ]);
});

test('each chart has a file and a workbook of its own', async () => {
  const file = await opened(
    deck((layer) => [put(thingId('a'), layer, {}), put(thingId('b'), layer, {})]),
  );
  await expectSound(file);
  const relations = await file.relations('ppt/charts/chart2.xml');
  const targets = [...relations.values()];
  expect(targets.map(({ target }) => target)).toEqual(['../embeddings/Workbook2.xlsx']);
});

test('the text of the shape is the title', async () => {
  expect(linesIn(only(await chartOf({ text: richOf('Sales') }), 'c:title'))).toEqual(['Sales']);
  const bare = await chartOf();
  expect(every(bare, 'c:title')).toHaveLength(0);
  expect(value(bare, 'c:autoTitleDeleted')).toBe('1');
});

test('colors of the theme are named, others are not', async () => {
  const accent = forest.colors.find(({ id }) => id === 'theme-accent2');
  const chart: Chart = { ...SAMPLE_CHART, colors: ['#123456', accent?.color ?? '#000000'] };
  const { xml } = await opened({ ...withChart({ chart }), styles: forest });
  const [first, second] = every(await xml('ppt/charts/chart1.xml'), 'c:ser');
  if (first === undefined || second === undefined) throw new Error('two series');
  expect(only(first, 'a:srgbClr').attrs['val']).toBe('123456');
  expect(only(second, 'a:schemeClr').attrs['val']).toBe('accent2');
});

test('the letters are as much larger as the chart on a page that is no slide', async () => {
  const size = async (diagram: Diagram): Promise<number> => {
    const { xml } = await opened(diagram);
    const [letters] = every(await xml('ppt/charts/chart1.xml'), 'a:defRPr');
    return Number(letters?.attrs['sz']);
  };
  const page = newPage('Plain');
  const layer = page.things[0]?.id ?? '';
  const plain = {
    ...newDiagram(),
    pages: [{ ...page, things: [...page.things, put(thingId('c'), layer, {})] }],
  };
  expect(await size(plain)).toBeGreaterThan((await size(withChart())) * 1.5);
});

describe('a picture', () => {
  test.each([
    ['turned', { rotation: 20 }],
    ['without numbers', { chart: { as: 'column', series: [], rows: [] }, text: richOf('Soon') }],
  ] as const)('when it is %s', async (_, more) => {
    const { paint, drawn } = painter();
    const diagram = withChart(more);
    const slide = await slideOf(diagram, 1, { painter: paint });
    expect(called(slide, 'c').name).toBe('p:pic');
    expect(drawn).toHaveLength(1);
    await expectSound(await opened(diagram, { painter: paint }));
  });
});
