/** What charts look like: how high, how wide and where their pieces are, and what is written beside them. */
import { describe, expect, test } from 'bun:test';

import { assert, double, property } from 'fast-check';

import type { Mark } from '../src/canvas/marks';
import { chartColor, SAMPLE_CHART, withChartColor, type Chart } from '../src/chart';
import { chartMarks } from '../src/draw/chartMarks';
import { drawSvg } from '../src/draw/svg';
import { guessed } from '../src/draw/text';
import { richOf, type Shape } from '../src/model';
import { chartOn, chartsOf, one, onSlide } from './chartsMade';

const inside = (marks: readonly (Mark | string)[], tag: string): Mark[] =>
  marks.flatMap((of) =>
    typeof of === 'string' ? [] : [...(of.tag === tag ? [of] : []), ...inside(of.children, tag)],
  );
const SIZE = { width: 400, height: 300 };
const drawn = (chart: Chart, size = SIZE, more: Partial<Shape> = {}) => {
  const marks = chartMarks(chartOn('l', chart, more), size, guessed);
  const texts = inside(marks, 'text').map((of) =>
    inside([of], 'tspan')
      .flatMap(({ children }) => children.filter((child) => typeof child === 'string'))
      .join(''),
  );
  return { marks, texts, rects: inside(marks, 'rect'), paths: inside(marks, 'path') };
};
const side = (of: Mark | undefined, name: string): number => Number(of?.attrs[name]);

describe('drawn', () => {
  test('columns stand on one line, as high as their numbers', () => {
    const { rects } = drawn(one('column', [10, 20, -10]));
    const [a, b, c] = rects;
    expect(rects).toHaveLength(3);
    expect(side(b, 'height')).toBeCloseTo(side(a, 'height') * 2);
    expect(side(a, 'y') + side(a, 'height')).toBeCloseTo(side(b, 'y') + side(b, 'height'));
    // One below 0 hangs from that line
    expect(side(c, 'y')).toBeCloseTo(side(a, 'y') + side(a, 'height'));
    expect(side(c, 'height')).toBeCloseTo(side(a, 'height'));
  });
  test('bars lie, the first at the top', () => {
    const { rects } = drawn(one('bar', [10, 20]));
    expect(side(rects[1], 'width')).toBeCloseTo(side(rects[0], 'width') * 2);
    expect(side(rects[0], 'x')).toBeCloseTo(side(rects[1], 'x'));
    expect(side(rects[0], 'y')).toBeLessThan(side(rects[1], 'y'));
  });
  test('pieces on each other share a place, and beside each other they do not', () => {
    const chart: Chart = {
      as: 'column',
      series: ['a', 'b'],
      rows: [{ label: 'r', values: [10, 10] }],
    };
    const [a, b] = drawn({ ...chart, stacked: true }).rects;
    expect(side(a, 'x')).toBe(side(b, 'x'));
    expect(side(b, 'y') + side(b, 'height')).toBeLessThan(side(a, 'y'));
    const [c, d] = drawn(chart).rects;
    expect(side(c, 'x') + side(c, 'width')).toBeLessThan(side(d, 'x'));
  });
  test('a line is interrupted where a number is missing', () => {
    const line = (values: readonly (number | undefined)[]) =>
      drawn(one('line', values)).paths.find(({ attrs }) => attrs['stroke-linecap'] === 'round');
    expect(String(line([1, 2, 3])?.attrs['d']).match(/M/gu)).toHaveLength(1);
    expect(String(line([1, 2, undefined, 3, 4])?.attrs['d']).match(/M/gu)).toHaveLength(2);
  });
  test('the parts of a circle leave out what cannot be one', () => {
    const { paths, texts } = drawn({ ...one('pie', [3, -4, undefined, 0, 1]), numbers: true });
    expect(paths).toHaveLength(2);
    expect(texts).toContain('75%');
    expect(texts).toContain('25%');
    expect(drawn({ ...one('pie', [undefined, 5]), numbers: true }).texts).toContain('100%');
    expect(drawn(one('pie', [0, -1])).paths).toHaveLength(0);
  });
  test('each keeps its color when the kind changes', () => {
    const fills = drawn(SAMPLE_CHART).rects.map(({ attrs }) => attrs['fill']);
    expect(new Set(fills)).toEqual(
      new Set([chartColor(SAMPLE_CHART, 0), chartColor(SAMPLE_CHART, 1)]),
    );
    const red = withChartColor(SAMPLE_CHART, 1, '#ff0000');
    expect(red.colors).toEqual([chartColor(SAMPLE_CHART, 0), '#ff0000']);
  });
  test('says what its colors are, but not for a single one', () => {
    expect(drawn(SAMPLE_CHART).texts.slice(-2)).toEqual(['2025', '2026']);
    expect(drawn(SAMPLE_CHART).texts).toContain('Q1');
    expect(drawn(one('column', [1])).texts).not.toContain('a');
    expect(drawn(one('pie', [1, 2])).texts).toContain('r1');
  });
  test('writes numbers only where they are wanted', () => {
    expect(drawn(SAMPLE_CHART).texts).not.toContain('74');
    expect(drawn({ ...SAMPLE_CHART, numbers: true }).texts).toContain('74');
    expect(drawn({ ...SAMPLE_CHART, numbers: true, stacked: true }).texts).toContain('74');
  });
  test('leaves out names that have no room', () => {
    const many = one(
      'column',
      Array.from({ length: 60 }, (_, i) => i),
    );
    const names = drawn(many).texts.filter((text) => text.startsWith('r'));
    expect(names[0]).toBe('r0');
    expect(names.length).toBeLessThan(20);
  });
  test('stands below its title', () => {
    const top = (more: Partial<Shape>) =>
      Math.min(
        ...drawn(SAMPLE_CHART, undefined, more).paths.map(({ attrs }) =>
          Number(/^M[^ ,]+[ ,](?<y>[\d.]+)/u.exec(String(attrs['d']))?.groups?.['y']),
        ),
      );
    expect(top({ text: richOf('Sales') })).toBeGreaterThan(top({}) + 10);
  });
  test('any chart in any size is drawn within reason', async () => {
    await assert(
      property(
        chartsOf,
        double({ min: 0, max: 900, noNaN: true }),
        double({ min: 0, max: 900, noNaN: true }),
        (chart, width, height) => {
          const { marks, rects } = drawn(chart, { width, height });
          expect(JSON.stringify(marks)).not.toContain('null');
          rects.forEach((rect) => {
            expect(side(rect, 'x')).toBeGreaterThanOrEqual(-0.01);
            expect(side(rect, 'x') + side(rect, 'width')).toBeLessThanOrEqual(width + 0.01);
            expect(side(rect, 'y')).toBeGreaterThanOrEqual(-0.01);
            expect(side(rect, 'y') + side(rect, 'height')).toBeLessThanOrEqual(height + 0.01);
          });
        },
      ),
    );
  });
  test('is in the picture of the page', () => {
    expect(drawSvg(onSlide(SAMPLE_CHART), { measure: guessed })).toContain('Q4');
  });
});
