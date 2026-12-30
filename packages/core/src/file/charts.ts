/** Charts in a file. In a `.drawio` file they are a word of our own in the style, in the form that our own files have. */
import type { Color } from '../brands';
import { CHART_KINDS, soundChart, type Chart, type ChartRow, type ChartSource } from '../chart';
import { DiagramError } from './error';
import type { Find } from './find';
import {
  color,
  flag,
  list,
  maybe,
  number,
  oneOf,
  pageId,
  partsOf,
  string,
  type Read,
} from './values';

const CHART = 'meguriChart';

const readRow: Read<ChartRow> = (value, at) => {
  const { need } = partsOf(value, at);
  return { label: need('label', string), values: need('values', list(maybe(number))) };
};
const readSource: Read<ChartSource> = (value, at) => {
  const { need } = partsOf(value, at);
  return { page: need('page', pageId), range: need('range', string) };
};
export const readChart: Read<Chart> = (value, at) => {
  const { need, get } = partsOf(value, at);
  const [stacked, numbers] = [get('stacked', flag, false), get('numbers', flag, false)];
  const colors = get<Color[] | undefined>('colors', list(color), undefined);
  const from = get<ChartSource | undefined>('from', readSource, undefined);
  const lines = get<number[] | undefined>('lines', list(number), undefined);
  const [least, most] = get<number[]>('range', list(number), []);
  return soundChart({
    as: need('as', oneOf(...CHART_KINDS)),
    series: need('series', list(string)),
    rows: need('rows', list(readRow)),
    ...(stacked ? { stacked } : {}),
    ...(numbers ? { numbers } : {}),
    ...(colors === undefined ? {} : { colors }),
    ...(from === undefined ? {} : { from }),
    ...(lines === undefined ? {} : { lines }),
    ...(least === undefined || most === undefined ? {} : { range: [least, most] }),
  });
};
/** Only what is not as usual, and `null` for a number that is missing. */
export const chartAs = (chart: Chart | undefined): object | undefined =>
  chart && {
    ...chart,
    rows: chart.rows.map(({ label, values }) => ({
      label,
      values: values.map((value) => value ?? null),
    })),
  };

/** One that somebody has damaged is left out, and the shape around it is still there. */
export function chartOf(find: Find): { readonly chart?: Chart } {
  const text = find(CHART);
  if (text === undefined) return {};
  try {
    return { chart: readChart(JSON.parse(decodeURIComponent(text)), '') };
  } catch (error) {
    if (error instanceof DiagramError || error instanceof SyntaxError || error instanceof URIError)
      return {};
    throw error;
  }
}
export const chartIn = (chart: Chart | undefined): Record<string, string | undefined> => ({
  [CHART]: chart && encodeURIComponent(JSON.stringify(chartAs(chart))),
});
