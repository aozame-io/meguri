import { describe, expect, test } from 'bun:test';

import type { Chart } from '../src/chart';
import type { Shape } from '../src/model';
import { frame, shapeAt, slideWith, solid, words } from './deckSamples';

const cache = (kind: 'str' | 'num', cells: Readonly<Record<number, string>>, format = ''): string =>
  `<c:${kind}Ref><c:f>S!A1</c:f><c:${kind}Cache>${format}<c:ptCount val="9"/>${Object.entries(cells)
    .map(([at, text]) => `<c:pt idx="${at}"><c:v>${text}</c:v></c:pt>`)
    .join('')}</c:${kind}Cache></c:${kind}Ref>`;
const LABELS = `<c:cat>${cache('str', { 0: 'Q1', 1: 'Q2' })}</c:cat>`;
type Ser = {
  readonly name?: string;
  readonly values: Readonly<Record<number, string>>;
  readonly more?: string;
  readonly labels?: string;
};
const ser = ({ name, values, more = '', labels = LABELS }: Ser): string =>
  `<c:ser>${name === undefined ? '' : `<c:tx>${cache('str', { 0: name })}</c:tx>`}${more}${labels}<c:val>${cache('num', values)}</c:val></c:ser>`;
async function chartOf(plot: string, around = '', after = ''): Promise<Shape & { chart: Chart }> {
  const page = await slideWith(frame(2, [10, 20, 300, 200], '<c:chart r:id="c"/>'), {
    leads: { c: ['chart', '../charts/chart1.xml'] },
    files: {
      'ppt/charts/chart1.xml': `<c:chartSpace xmlns:c="c" xmlns:a="a"><c:chart>${around}<c:plotArea>${plot}</c:plotArea></c:chart>${after}</c:chartSpace>`,
    },
  });
  const shape = shapeAt(page, 's2');
  if (shape.chart === undefined) throw new Error('no chart');
  return { ...shape, chart: shape.chart };
}
const bars = (more: string, ...all: readonly Ser[]): string =>
  `<c:barChart>${more}${all.map(ser).join('')}</c:barChart>`;
const COLUMN = '<c:barDir val="col"/><c:grouping val="clustered"/>';
const TWO = [
  { name: 'North', values: { 0: '1', 1: '2.5' } },
  { name: 'South', values: { 0: '3', 1: '-4' } },
] as const;

test('its numbers, their names and the colors of the theme', async () => {
  const { chart, box } = await chartOf(bars(COLUMN, ...TWO));
  expect(box).toEqual({ x: 10, y: 20, width: 300, height: 200 });
  expect(chart).toEqual({
    as: 'column',
    series: ['North', 'South'],
    rows: [
      { label: 'Q1', values: [1, 3] },
      { label: 'Q2', values: [2.5, -4] },
    ],
    colors: ['#cc0000', '#00aa00'],
  });
});
describe('kinds', () => {
  test.each([
    ['<c:barChart><c:barDir val="bar"/>', '</c:barChart>', 'bar'],
    ['<c:bar3DChart><c:barDir val="col"/>', '</c:bar3DChart>', 'column'],
    ['<c:lineChart>', '</c:lineChart>', 'line'],
    ['<c:pieChart>', '</c:pieChart>', 'pie'],
    ['<c:doughnutChart>', '</c:doughnutChart>', 'pie'],
  ] as const)('%s', async (before, after, as) => {
    const { chart } = await chartOf(`${before}${TWO.map(ser).join('')}${after}`);
    expect(chart.as).toBe(as);
    expect(chart.series).toHaveLength(as === 'pie' ? 1 : 2);
  });
});
test('columns that lie on each other, with their numbers', async () => {
  const more =
    '<c:barDir val="col"/><c:grouping val="stacked"/><c:dLbls><c:showVal val="1"/></c:dLbls>';
  const { chart } = await chartOf(bars(more, ...TWO));
  expect(chart).toMatchObject({ stacked: true, numbers: true });
});
test('a number that is missing is missing, and is not 0', async () => {
  const { chart } = await chartOf(
    bars(COLUMN, { name: 'a', values: { 1: '5' } }, { name: 'b', values: { 0: '0' } }),
  );
  expect(chart.rows.map(({ values }) => values)).toEqual([
    [undefined, 0],
    [5, undefined],
  ]);
});
test('days are written as days', async () => {
  const labels = `<c:cat>${cache('num', { 0: '45292' }, '<c:formatCode>m/d/yyyy</c:formatCode>')}</c:cat>`;
  const { chart } = await chartOf(bars(COLUMN, { name: 'a', values: { 0: '1' }, labels }));
  expect(chart.rows[0]?.label).toMatch(/2024/u);
});
test('colors that were chosen, also for the parts of a circle', async () => {
  const more = `<c:spPr>${solid('ABCDEF')}</c:spPr>`;
  const { chart } = await chartOf(bars(COLUMN, { name: 'a', values: { 0: '1' }, more }));
  expect(chart.colors?.[0]).toBe('#abcdef');
  const point = `<c:dPt><c:idx val="1"/><c:spPr>${solid('ABCDEF')}</c:spPr></c:dPt>`;
  const pie = await chartOf(
    `<c:pieChart>${ser({ name: 'a', values: { 0: '1', 1: '2' }, more: point })}</c:pieChart>`,
  );
  expect(pie.chart.colors).toEqual(['#cc0000', '#abcdef']);
});
describe('the title', () => {
  const one = bars(COLUMN, { name: 'Sales', values: { 0: '1' } });
  const rich = `<c:title><c:tx><c:rich><a:bodyPr/>${words('Money')}</c:rich></c:tx></c:title>`;
  test('is the text of the shape', async () => {
    const { text, textLook } = await chartOf(one, rich);
    expect(text[0]?.text).toBe('Money');
    expect(textLook).toMatchObject({ bold: true, align: 'center' });
  });
  test('is the name of what is counted when that is one thing', async () => {
    const { text } = await chartOf(one);
    expect(text[0]?.text).toBe('Sales');
    const two = await chartOf(bars(COLUMN, ...TWO));
    expect(two.text).toEqual([]);
  });
  test('is none where it was taken away', async () => {
    const { text } = await chartOf(one, '<c:autoTitleDeleted val="1"/>');
    expect(text).toEqual([]);
  });
});
test('its letters', async () => {
  const letters = `<c:txPr><a:bodyPr/><a:p><a:pPr><a:defRPr sz="1500">${solid('123456')}</a:defRPr></a:pPr></a:p></c:txPr>`;
  const { textLook } = await chartOf(bars(COLUMN, ...TWO), '', letters);
  expect(textLook).toMatchObject({ size: 20, color: '#123456' });
});
test('of a kind that is not known here is a frame', () =>
  expect(chartOf('<c:surfaceChart/>')).rejects.toThrow('no chart'));
