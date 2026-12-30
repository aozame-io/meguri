/** A chart as those of PowerPoint, with colors, letters and numbers that can be changed there. */
import { columnName } from '../cells/cells';
import { chartColor, type Chart } from '../chart';
import { inkOn } from '../draw/chartPen';
import { numberText } from '../draw/chartScale';
import type { XmlElement } from '../file/xml';
import type { TextLook } from '../model';
import { themeStyle, type SlideTheme } from '../theme';
import { typefaceOf } from './letters';
import { colorOf, emu, filled, points, x } from './parts';
import { SHEET } from './workbook';

export type ChartLook = {
  readonly theme: SlideTheme | undefined;
  readonly letters: TextLook;
  /** The style that the color of the letters goes by. */
  readonly style: string | undefined;
  readonly scale: number;
  readonly title: XmlElement | undefined;
  /** What is behind it and around it. */
  readonly paper: readonly (XmlElement | undefined)[];
};

const val = (name: string, value: string | number | boolean): XmlElement =>
  x(`c:${name}`, { val: value });
const ACCENTS = ['accent1', 'accent2', 'accent3', 'accent4'] as const;
/** The color of a piece, by its name in the theme when it is there. */
function inked(chart: Chart, at: number, { theme }: ChartLook): XmlElement {
  const color = chartColor(chart, at);
  const accent = ACCENTS.find((one) => theme?.colors[one] === color);
  return filled(colorOf(color, { theme, style: accent && themeStyle(accent) }));
}
const lettersFor = ({ letters, theme, style, scale }: ChartLook): XmlElement =>
  x(
    'c:txPr',
    {},
    x('a:bodyPr'),
    x('a:lstStyle'),
    x(
      'a:p',
      {},
      x(
        'a:pPr',
        {},
        x(
          'a:defRPr',
          { sz: Math.min(400_000, Math.max(100, points(letters.size * scale))), b: false },
          filled(colorOf(letters.color, { theme, style })),
          x('a:latin', { typeface: typefaceOf(letters.family, theme, false) }),
        ),
      ),
      x('a:endParaRPr'),
    ),
  );

const range = (column: number, from: number, to = from): string => {
  const at = (row: number): string => `$${columnName(column)}$${String(row)}`;
  return `${SHEET}!${from === to ? at(from) : `${at(from)}:${at(to)}`}`;
};
const cached = (values: readonly (string | undefined)[]): XmlElement[] => [
  val('ptCount', values.length),
  ...values.flatMap((value, idx) =>
    value === undefined ? [] : [x('c:pt', { idx }, x('c:v', {}, value))],
  ),
];
const textsAt = (at: string, texts: readonly string[]): XmlElement =>
  x('c:strRef', {}, x('c:f', {}, at), x('c:strCache', {}, ...cached(texts)));

/** What is written beside the pieces, or on them: the numbers, or the parts of a hundred. */
const shows = ({ numbers, as }: Chart): XmlElement[] => [
  val('showLegendKey', false),
  val('showVal', numbers === true && as !== 'pie'),
  val('showCatName', false),
  val('showSerName', false),
  val('showPercent', numbers === true && as === 'pie'),
  val('showBubbleSize', false),
];
/** Smaller parts of a circle have no room for a number. */
const LEAST = 0.04;
/** The numbers of a series, in letters that can be read on its color where they stand on it. */
function labels(chart: Chart, at: number, look: ChartLook): XmlElement {
  const on = (piece: number): XmlElement =>
    lettersFor({
      ...look,
      style: undefined,
      letters: { ...look.letters, color: inkOn(chartColor(chart, piece)) },
    });
  if (chart.numbers !== true || (chart.as !== 'pie' && chart.stacked !== true))
    return x('c:dLbls', {}, ...shows(chart));
  if (chart.as !== 'pie') return x('c:dLbls', {}, on(at), val('dLblPos', 'ctr'), ...shows(chart));
  const parts = chart.rows.map(({ values }) => Math.max(0, values[at] ?? 0));
  const all = parts.reduce((sum, part) => sum + part, 0);
  const each = parts.map((part, idx) =>
    x(
      'c:dLbl',
      {},
      val('idx', idx),
      ...(part < all * LEAST
        ? [val('delete', true)]
        : [on(idx), val('dLblPos', 'ctr'), ...shows(chart)]),
    ),
  );
  return x('c:dLbls', {}, ...each, val('dLblPos', 'ctr'), ...shows(chart));
}
function seriesOf(chart: Chart, at: number, look: ChartLook): XmlElement {
  const { rows, series, as } = chart;
  const last = rows.length + 1;
  const color = inked(chart, at, look);
  const thick = emu(Math.max(2, look.letters.size / 7) * look.scale);
  const values = rows.map(({ values: all }) => all[at]);
  const parts = rows.map((_, idx) =>
    x(
      'c:dPt',
      {},
      val('idx', idx),
      val('bubble3D', false),
      x('c:spPr', {}, inked(chart, idx, look)),
    ),
  );
  const drawn = {
    column: [x('c:spPr', {}, color), val('invertIfNegative', false)],
    bar: [x('c:spPr', {}, color), val('invertIfNegative', false)],
    line: [
      x('c:spPr', {}, x('a:ln', { w: thick, cap: 'rnd' }, color, x('a:round'))),
      x('c:marker', {}, val('symbol', 'circle'), val('size', 6), x('c:spPr', {}, color)),
    ],
    pie: parts,
  }[as];
  return x(
    'c:ser',
    {},
    val('idx', at),
    val('order', at),
    x('c:tx', {}, textsAt(range(at + 1, 1), [series[at] ?? ''])),
    ...drawn,
    labels(chart, at, look),
    x(
      'c:cat',
      {},
      textsAt(
        range(0, 2, last),
        rows.map(({ label }) => label),
      ),
    ),
    x(
      'c:val',
      {},
      x(
        'c:numRef',
        {},
        x('c:f', {}, range(at + 1, 2, last)),
        x(
          'c:numCache',
          {},
          x('c:formatCode', {}, 'General'),
          ...cached(values.map((value) => (value === undefined ? undefined : String(value)))),
        ),
      ),
    ),
    as === 'line' ? val('smooth', false) : undefined,
  );
}

const [ROWS, NUMBERS] = [111_111_111, 222_222_222];
const axes = (): XmlElement[] => [val('axId', ROWS), val('axId', NUMBERS)];
/** The columns, bars, lines or parts, as many as there are series. */
function plot(chart: Chart, look: ChartLook): XmlElement {
  const all = chart.series.map((_, at) => seriesOf(chart, at, look));
  if (chart.as === 'pie')
    return x(
      'c:pieChart',
      {},
      val('varyColors', true),
      ...all.slice(0, 1),
      val('firstSliceAng', 0),
    );
  if (chart.as === 'line')
    return x(
      'c:lineChart',
      {},
      val('grouping', 'standard'),
      val('varyColors', false),
      ...all,
      val('marker', true),
      ...axes(),
    );
  const isStacked = chart.stacked === true;
  return x(
    'c:barChart',
    {},
    val('barDir', chart.as === 'bar' ? 'bar' : 'col'),
    val('grouping', isStacked ? 'stacked' : 'clustered'),
    val('varyColors', false),
    ...all,
    val('gapWidth', 67),
    val('overlap', isStacked ? 100 : 0),
    ...axes(),
  );
}

function axis(chart: Chart, look: ChartLook, isNumbers: boolean): XmlElement {
  const lies = chart.as === 'bar';
  const { theme, letters, style, scale } = look;
  const wire = (alpha: number): XmlElement =>
    x(
      'c:spPr',
      {},
      x('a:ln', { w: emu(scale) }, filled(colorOf(letters.color, { theme, style, alpha }))),
    );
  const isWhole = chart.rows.every(({ values }) =>
    values.every((value) => value === undefined || !numberText(value).includes('.')),
  );
  return x(
    isNumbers ? 'c:valAx' : 'c:catAx',
    {},
    val('axId', isNumbers ? NUMBERS : ROWS),
    // The first bar is the uppermost
    x('c:scaling', {}, val('orientation', lies && !isNumbers ? 'maxMin' : 'minMax')),
    val('delete', false),
    val('axPos', isNumbers === lies ? 'b' : 'l'),
    isNumbers ? x('c:majorGridlines', {}, wire(0.15)) : undefined,
    x('c:numFmt', { formatCode: isNumbers && isWhole ? '#,##0' : 'General', sourceLinked: false }),
    val('majorTickMark', 'none'),
    val('minorTickMark', 'none'),
    val('tickLblPos', isNumbers ? 'nextTo' : 'low'),
    isNumbers ? x('c:spPr', {}, x('a:ln', {}, x('a:noFill'))) : wire(0.6),
    lettersFor(look),
    val('crossAx', isNumbers ? ROWS : NUMBERS),
    val('crosses', isNumbers && lies ? 'max' : 'autoZero'),
    ...(isNumbers
      ? [val('crossBetween', 'between')]
      : [val('auto', true), val('lblAlgn', 'ctr'), val('lblOffset', 100)]),
  );
}

/** The file of a chart. It names the first file that it leads to, the workbook. */
export const chartFile = (chart: Chart, look: ChartLook): XmlElement =>
  x(
    'c:chartSpace',
    {
      'xmlns:c': 'http://schemas.openxmlformats.org/drawingml/2006/chart',
      'xmlns:a': 'http://schemas.openxmlformats.org/drawingml/2006/main',
      'xmlns:r': 'http://schemas.openxmlformats.org/officeDocument/2006/relationships',
    },
    val('date1904', false),
    val('roundedCorners', false),
    x(
      'c:chart',
      {},
      look.title &&
        x('c:title', {}, x('c:tx', {}, { ...look.title, name: 'c:rich' }), val('overlay', false)),
      val('autoTitleDeleted', look.title === undefined),
      x(
        'c:plotArea',
        {},
        x('c:layout'),
        plot(chart, look),
        ...(chart.as === 'pie' ? [] : [axis(chart, look, false), axis(chart, look, true)]),
      ),
      chart.as === 'pie' || chart.series.length > 1
        ? x('c:legend', {}, val('legendPos', 'b'), val('overlay', false), lettersFor(look))
        : undefined,
      val('plotVisOnly', true),
      val('dispBlanksAs', 'gap'),
    ),
    x('c:spPr', {}, ...look.paper),
    lettersFor(look),
    x('c:externalData', { 'r:id': 'rId1' }, val('autoUpdate', false)),
  );
