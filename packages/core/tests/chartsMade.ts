/** Charts for the tests: on a slide, with one series, and any at all. */
import { array, constantFrom, double, option, record, string } from 'fast-check';

import { CHART_KINDS, soundChart, type Chart } from '../src/chart';
import { freshShape } from '../src/editor/newShapes';
import type { Diagram, Shape } from '../src/model';
import { thingId } from './ids';
import { deck } from './pptxDeck';

export const chartOn = (layer: string, chart: Chart, more: Partial<Shape> = {}): Shape => ({
  ...freshShape('chart', thingId(layer), { x: 100, y: 100, width: 400, height: 300 }),
  id: thingId('c'),
  chart,
  ...more,
});
export const onSlide = (chart: Chart, more: Partial<Shape> = {}): Diagram =>
  deck((layer) => [chartOn(layer, chart, more)]);
export const one = (as: Chart['as'], values: readonly (number | undefined)[]): Chart => ({
  as,
  series: ['a'],
  rows: values.map((value, i) => ({ label: `r${String(i)}`, values: [value] })),
});
export const chartsOf = record({
  as: constantFrom(...CHART_KINDS),
  series: array(string(), { maxLength: 4 }),
  rows: array(
    record({
      label: string(),
      values: array(option(double(), { nil: undefined }), { maxLength: 5 }),
    }),
    { maxLength: 6 },
  ),
  stacked: constantFrom(true, undefined),
  numbers: constantFrom(true, undefined),
}).map(soundChart);
