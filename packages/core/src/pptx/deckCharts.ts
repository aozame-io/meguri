/** Charts of a PowerPoint file: their numbers and colors. The numbers are those that the file shows. */
import type { Color } from '../brands';
import { soundChart, CHART, type Chart, type ChartKind } from '../chart';
import { newShape } from '../file/fresh';
import { el, type XmlElement } from '../file/xml';
import { plain, type Run, type Shape } from '../model';
import { fillIn, strokeIn } from './deckLooks';
import type { DeckWork } from './deckPart';
import type { About, Placing } from './deckShapes';
import { toldIn } from './deckText';
import { allIn, deepIn, into, isOn, letterSize, saying } from './deckXml';

const KINDS: Readonly<Record<string, ChartKind>> = {
  barChart: 'column',
  bar3DChart: 'column',
  lineChart: 'line',
  line3DChart: 'line',
  areaChart: 'line',
  area3DChart: 'line',
  scatterChart: 'line',
  radarChart: 'line',
  stockChart: 'line',
  pieChart: 'pie',
  pie3DChart: 'pie',
  doughnutChart: 'pie',
  ofPieChart: 'pie',
};
const val = (element: XmlElement | undefined, name: string): string | undefined =>
  into(element, name)?.attrs['val'];

/** A day is a number in a workbook, counted from the end of 1899. */
const dayOf = (value: number): string =>
  new Date(Date.UTC(1899, 11, 30) + Math.round(value) * 86_400_000).toISOString().slice(0, 10);
const MOST_DAYS = 2_958_465;
/** What the cells of a row or a column say, by their numbers from 0. */
function cellsIn(holder: XmlElement | undefined): ReadonlyMap<number, string> {
  const [source] = allIn(holder);
  const cache = allIn(source).find(({ name }) => name.endsWith('Cache')) ?? source;
  // With labels in several steps, the first one has those beside the numbers
  const list = into(cache, 'lvl') ?? cache;
  const format = into(cache, 'formatCode');
  const isDay = /[dy]/iu.test(saying(format).replaceAll(/"[^"]*"/gu, ''));
  return new Map(
    allIn(list, 'pt').map((point) => {
      const text = saying(into(point, 'v'));
      const day = Number(text);
      const isKnown = isDay && text !== '' && day > 0 && day <= MOST_DAYS;
      return [Number(point.attrs['idx'] ?? 0), isKnown ? dayOf(day) : text];
    }),
  );
}
const numberOf = (text: string | undefined): number | undefined =>
  text === undefined || text.trim() === '' ? undefined : Number(text);

function chartIn(file: XmlElement, { painter, theme }: DeckWork): Chart | undefined {
  const plots = allIn(into(file, 'chart', 'plotArea')).filter(({ name }) =>
    Object.hasOwn(KINDS, name),
  );
  const [first] = plots;
  if (first === undefined) return undefined;
  const kind = KINDS[first.name] ?? 'column';
  const as = kind === 'column' && val(first, 'barDir') === 'bar' ? 'bar' : kind;
  const all = plots.flatMap((plot) => allIn(plot, 'ser'));
  const series = as === 'pie' ? all.slice(0, 1) : all;
  const values = series.map((one) => cellsIn(into(one, 'val') ?? into(one, 'yVal')));
  const labels = cellsIn(
    series.map((one) => into(one, 'cat') ?? into(one, 'xVal')).find((one) => one !== undefined),
  );
  const count =
    Math.max(0, ...[labels, ...values].map((cells) => Math.max(0, ...cells.keys()))) + 1;
  const accent = (at: number): Color =>
    theme.inkIn(el('solidFill', {}, [el('schemeClr', { val: `accent${String((at % 6) + 1)}` })]))
      ?.color ?? '#808080';
  const colorIn = (holder: XmlElement | undefined, at: number): Color => {
    const own = into(holder, 'spPr');
    const line = strokeIn([into(own, 'ln')], painter).look.stroke;
    const fill = fillIn(own, painter)?.look;
    const said = fill?.fill ?? fill?.paints?.[0]?.stops[0]?.color;
    return (as === 'line' ? (line ?? said) : said) ?? accent(at);
  };
  const [only] = series;
  const pieces = allIn(only, 'dPt');
  const colors =
    as === 'pie'
      ? Array.from({ length: count }, (_, at) =>
          colorIn(
            pieces.find((one) => val(one, 'idx') === String(at)),
            at,
          ),
        )
      : series.map((one, at) => colorIn(one, at));
  const shows = ['showVal', 'showPercent'].some((name) =>
    plots.some((plot) => deepIn(plot, name).some(({ attrs }) => isOn(attrs['val']))),
  );
  const isStacked = (val(first, 'grouping') ?? '').toLowerCase().includes('stacked');
  return soundChart({
    as,
    series: series.map((one, at) => {
      const text = cellsIn(into(one, 'tx')).get(0) ?? saying(into(one, 'tx'));
      return text === '' ? String(at + 1) : text;
    }),
    rows: Array.from({ length: count }, (_, row) => ({
      label: labels.get(row) ?? (labels.size === 0 ? String(row + 1) : ''),
      values: values.map((cells) => numberOf(cells.get(row))),
    })),
    ...(isStacked && (as === 'column' || as === 'bar') ? { stacked: true } : {}),
    ...(shows ? { numbers: true } : {}),
    colors,
  });
}

/** How a title is written that says nothing of it. */
const titleStyle = (size: number): XmlElement =>
  el('lstStyle', {}, [
    el('lvl1pPr', { algn: 'ctr' }, [el('defRPr', { b: '1', sz: String(size * 90) })]),
  ]);
/** What the letters beside a chart are, when nothing says it: ten points. */
const LETTERS = 40 / 3;
export function chartFrom(
  file: XmlElement,
  { id, parent, stand }: Placing,
  about: About,
  work: DeckWork,
): Shape | undefined {
  const chart = chartIn(file, work);
  if (chart === undefined) return undefined;
  const { painter, theme } = work;
  const base = newShape(CHART, parent, stand.box);
  const letters = into(file, 'txPr');
  const source = {
    theme,
    styleOf: painter.styleOf,
    bodies: [],
    linkOf: () => undefined,
  };
  const beside = toldIn(letters, { ...source, styles: [into(letters, 'p', 'pPr')] });
  const paragraph = into(letters, 'p', 'pPr', 'defRPr');
  const ink = theme.inkIn(into(paragraph, 'solidFill'));
  const size = letterSize(paragraph?.attrs['sz']) ?? LETTERS;
  const title = into(file, 'chart', 'title');
  const rich = into(title, 'tx', 'rich');
  const head = toldIn(rich, {
    ...source,
    styles: [
      el('lstStyle', {}, [{ ...(into(rich, 'p', 'pPr') ?? el('pPr', {})), name: 'lvl1pPr' }]),
      titleStyle(size),
    ],
  });
  const color = ink?.color ?? '#000000';
  // A chart has one look for all its letters, so what is other about its title is said by those
  const own: Partial<Run> = {
    ...(Math.abs(head.look.size - size) < 0.01 ? {} : { size: head.look.size }),
    ...(head.look.color === color ? {} : { color: head.look.color }),
  };
  // One without a title of its own is called as what it counts, when that is one thing
  const [alone] = chart.series;
  const count = deepIn(into(file, 'chart', 'plotArea'), 'ser').length;
  const isNamed = !isOn(val(into(file, 'chart'), 'autoTitleDeleted')) && count === 1;
  const usual = isNamed && alone !== undefined ? [{ text: alone }] : [];
  const text =
    plain(head.text).trim() === ''
      ? usual
      : head.text.flatMap((run): Run[] => [{ ...own, ...run }]);
  const paper = into(file, 'spPr');
  const fill = fillIn(paper, painter);
  const stroke = strokeIn([into(paper, 'ln')], painter);
  const style = painter.styleOf(ink);
  const styled = {
    ...(fill?.style === undefined ? {} : { fill: fill.style }),
    ...(stroke.style === undefined ? {} : { stroke: stroke.style }),
    ...(style === undefined ? {} : { color: style }),
  };
  return {
    ...base,
    ...about,
    id,
    chart,
    text,
    ...(Object.keys(styled).length === 0 ? {} : { styled }),
    look: { ...base.look, ...fill?.look, fill: fill?.look.fill, ...stroke.look },
    textLook: {
      ...base.textLook,
      size,
      family: beside.look.family,
      color,
      bold: text.length === 0 ? true : head.look.bold,
      italic: head.look.italic,
      align: head.look.align,
      valign: 'top',
    },
  };
}
