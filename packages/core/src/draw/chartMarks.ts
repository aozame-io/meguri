/** What a chart looks like, as marks. */
import type { Box } from '../canvas/geometry';
import { mark, type Mark } from '../canvas/marks';
import { chartColor, type Chart } from '../chart';
import type { Shape } from '../model';
import { CLOSE, curve, ellipse, jump, line, open, pathText, type Path } from '../shapes/path';
import { inkOn, legendIn, penFor, ROOM, type Pen } from './chartPen';
import { numberText, rangeOf, ticksOf } from './chartScale';
import type { Measure } from './text';
import { textAround } from './textMarks';

/** The part of its place that a row of columns takes. */
const THICK = 0.6;
/** Between two pieces that would touch. */
const GAP = 2;

/** Along the numbers, and along the rows: on the sheet, or turned for bars that lie. */
type Turned = {
  readonly plot: Box;
  /** From the least number to the most: where it is. */
  readonly at: (value: number) => number;
  /** The middle of a row, and how much room it has. */
  readonly middleOf: (row: number) => number;
  readonly room: number;
};
const rectOf = (lies: boolean, from: number, to: number, along: number, thick: number): Box => {
  const [least, long] = [Math.min(from, to), Math.abs(to - from)];
  return lies
    ? { x: least, y: along, width: long, height: thick }
    : { x: along, y: least, width: thick, height: long };
};

const isLine = ({ as, lines }: Chart, series: number): boolean =>
  as === 'line' || lines?.includes(series) === true;
type Piece = { readonly series: number; readonly value: number; readonly box: Box };
/** A piece for each number: beside those of its row, or on them. */
function piecesOf(chart: Chart, { at, middleOf, room }: Turned): Piece[] {
  const lies = chart.as === 'bar';
  const isStacked = chart.stacked === true;
  const wide = room * THICK;
  const own = [...chart.series.keys()].filter((i) => !isLine(chart, i));
  const each = isStacked ? wide : wide / Math.max(1, own.length);
  const between = isStacked || each < GAP * 3 ? 0 : GAP;
  return chart.rows.flatMap(({ values }, row) => {
    const start = middleOf(row) - wide / 2;
    const sums = { up: 0, down: 0 };
    return values.flatMap((value, series): Piece[] => {
      if (value === undefined || isLine(chart, series)) return [];
      const side = value < 0 ? 'down' : 'up';
      const from = isStacked ? sums[side] : 0;
      sums[side] += value;
      const [a, b] = [at(from), at(from + value)];
      // On another piece, a little of the paper is seen between the two
      const gap = isStacked && from !== 0 && Math.abs(b - a) > GAP * 2 ? GAP * Math.sign(b - a) : 0;
      const along = start + (isStacked ? 0 : own.indexOf(series) * each) + between / 2;
      return [{ series, value, box: rectOf(lies, a + gap, b, along, each - between) }];
    });
  });
}
function pieceMarks(chart: Chart, turned: Turned, pen: Pen): Mark[] {
  const lies = chart.as === 'bar';
  const over = lineMarks(chart, turned, pen);
  const pieces = piecesOf(chart, turned);
  const marks = pieces.map(({ series, box }) =>
    mark('rect', { ...box, fill: chartColor(chart, series) }),
  );
  if (chart.numbers !== true) return [...marks, ...over];
  const texts = pieces.flatMap(({ value, box, series }) => {
    const text = numberText(value);
    const [width, height] = [pen.widthOf(text), pen.size];
    const [x, y] = [box.x + box.width / 2, box.y + box.height / 2];
    if (chart.stacked === true) {
      if (width + 4 > box.width || height > box.height) return [];
      return pen.write(text, { x, y, color: inkOn(chartColor(chart, series)) });
    }
    const sign = value < 0 ? -1 : 1;
    if (lies) {
      if (height > box.height * 1.3) return [];
      const end = sign > 0 ? box.x + box.width : box.x;
      return pen.write(text, {
        x: end + sign * pen.size * 0.3,
        y,
        align: sign > 0 ? 'left' : 'right',
      });
    }
    if (width > turned.room * 1.1 || width > box.width * 1.6) return [];
    const end = sign > 0 ? box.y : box.y + box.height;
    return pen.write(text, { x, y: end - sign * pen.size * 0.7 });
  });
  return [...marks, ...over, ...texts];
}

function lineMarks(chart: Chart, { at, middleOf, room }: Turned, pen: Pen): Mark[] {
  const lies = chart.as === 'bar';
  const width = Math.max(2, pen.size / 7);
  const dot = width * 1.8;
  const hasDots = room > dot * 3;
  return chart.series.flatMap((_, series) => {
    if (!isLine(chart, series)) return [];
    const color = chartColor(chart, series);
    const places = chart.rows.map(({ values }, row) => {
      const value = values[series];
      if (value === undefined) return undefined;
      const [along, far] = [middleOf(row), at(value)];
      return lies ? { x: far, y: along, value } : { x: along, y: far, value };
    });
    const known = places.filter((place) => place !== undefined);
    // Where a number is missing the line is interrupted
    const path = places.flatMap((place, i): Path =>
      place === undefined
        ? []
        : [places[i - 1] === undefined ? jump(place.x, place.y) : line(place.x, place.y)],
    );
    return [
      mark('path', {
        d: pathText(path),
        fill: 'none',
        stroke: color,
        'stroke-width': width,
        'stroke-linejoin': 'round',
        'stroke-linecap': 'round',
      }),
      ...known
        .filter((_place, i) => hasDots || known.length === 1 || i === known.length - 1)
        .map(({ x, y }) =>
          mark('path', { d: pathText(ellipse(x - dot, y - dot, dot * 2, dot * 2)), fill: color }),
        ),
      ...(chart.numbers === true
        ? known.flatMap(({ x, y, value }) => {
            const text = numberText(value);
            return pen.widthOf(text) > room ? [] : pen.write(text, { x, y: y - pen.size });
          })
        : []),
    ].filter(({ attrs }) => attrs['d'] !== '');
  });
}

/** A part of a circle from one place around it to another, both from 0 to 1 and beginning at the top. */
function partOfCircle(x: number, y: number, radius: number, from: number, to: number): Path {
  const count = Math.max(1, Math.ceil((to - from) * 4 - 1e-9));
  const turn = ((to - from) * 2 * Math.PI) / count;
  const reach = (4 / 3) * Math.tan(turn / 4) * radius;
  const on = (i: number) => {
    const angle = from * 2 * Math.PI + i * turn;
    const [across, down] = [Math.sin(angle), -Math.cos(angle)];
    return { x: x + across * radius, y: y + down * radius, dx: -down * reach, dy: across * reach };
  };
  const first = on(0);
  return [
    jump(x, y),
    line(first.x, first.y),
    ...Array.from({ length: count }, (_, i) => {
      const [a, b] = [on(i), on(i + 1)];
      return curve(a.x + a.dx, a.y + a.dy, b.x - b.dx, b.y - b.dy, b.x, b.y);
    }),
    CLOSE,
  ];
}
function pieMarks(chart: Chart, area: Box, pen: Pen): Mark[] {
  const radius = Math.min(area.width, area.height) / 2 - GAP;
  const parts = chart.rows.map(({ values: [value] }) => Math.max(0, value ?? 0));
  const all = parts.reduce((sum, value) => sum + value, 0);
  if (all <= 0 || radius <= GAP) return [];
  const [x, y] = [area.x + area.width / 2, area.y + area.height / 2];
  let past = 0;
  const slices = parts.map((value, i) => {
    const [from, to] = [past / all, (past + value) / all];
    past += value;
    const middle = (from + to) * Math.PI;
    const isWhole = value === all;
    // Moved out a little, so that the paper is seen between the parts, whatever color it has
    const [across, down] = isWhole ? [0, 0] : [Math.sin(middle), -Math.cos(middle)];
    const path = isWhole
      ? ellipse(x - radius, y - radius, radius * 2, radius * 2)
      : partOfCircle(x + across, y + down, radius, from, to);
    const text = `${String(Math.round((value / all) * 100))}%`;
    const hasRoom = (to - from) * Math.PI * 1.3 * radius > Math.max(pen.widthOf(text), pen.size);
    const spot = { x: x + across * radius * 0.65, y: y + down * radius * 0.65 };
    return { value, color: chartColor(chart, i), path, text: hasRoom ? text : '', spot };
  });
  const seen = slices.filter(({ value }) => value > 0);
  return [
    ...seen.map(({ path, color }) => mark('path', { d: pathText(path), fill: color })),
    ...seen.flatMap(({ text, spot, color }) =>
      chart.numbers === true && text !== ''
        ? pen.write(text, { ...spot, color: inkOn(color) })
        : [],
    ),
  ];
}

/** The names of the rows below the chart: as many of them as have room beside each other. */
function rowNames(chart: Chart, { plot, middleOf, room }: Turned, pen: Pen): Mark[] {
  const widest = Math.max(0, ...chart.rows.map(({ label }) => pen.widthOf(label)));
  const least = Math.min(widest, pen.size * 6) + pen.size * ROOM;
  const every = Math.max(1, Math.ceil(least / room));
  const y = plot.y + plot.height + pen.size * (ROOM + 0.6);
  return chart.rows.flatMap(({ label }, row) => {
    const text = row % every === 0 ? pen.cut(label, room * every - pen.size * ROOM) : '';
    return text === '' ? [] : pen.write(text, { x: middleOf(row), y });
  });
}

/** Columns, bars or lines, with their numbers and names beside them. */
function plotted(chart: Chart, area: Box, pen: Pen, color: string): Mark[] {
  const { size } = pen;
  const lies = chart.as === 'bar';
  const ticks = ticksOf(rangeOf(chart));
  const [low, high] = [ticks[0] ?? 0, ticks.at(-1) ?? 1];
  const beside = lies ? chart.rows.map(({ label }) => label) : ticks.map(numberText);
  const widest = Math.max(0, ...beside.map(pen.widthOf));
  const left = Math.min(widest, area.width * 0.35);
  // Half of the last number stands beside the last line
  const right = lies ? pen.widthOf(numberText(high)) / 2 : 0;
  const above = size * (chart.numbers === true && !lies ? 1.4 : 0.6);
  const x = area.x + left + size * ROOM;
  const plot = {
    x,
    y: area.y + above,
    width: area.x + area.width - right - x,
    height: area.height - above - size * (ROOM + 1.2),
  };
  const count = Math.max(1, chart.rows.length);
  const room = (lies ? plot.height : plot.width) / count;
  if (plot.width < size || plot.height < size) return [];
  const at = (value: number): number => {
    const part = (Math.min(high, Math.max(low, value)) - low) / (high - low);
    return lies ? plot.x + part * plot.width : plot.y + (1 - part) * plot.height;
  };
  const middleOf = (row: number): number => (lies ? plot.y : plot.x) + (row + 0.5) * room;
  const turned: Turned = { plot, at, middleOf, room };
  const wire = (value: number): Path =>
    lies
      ? open([at(value), plot.y], [at(value), plot.y + plot.height])
      : open([plot.x, at(value)], [plot.x + plot.width, at(value)]);
  const across = Math.ceil(
    Math.max(...ticks.map((tick) => pen.widthOf(numberText(tick)) + size)) /
      (plot.width / Math.max(1, ticks.length - 1)),
  );
  const down = Math.ceil((size * 1.2) / (plot.height / Math.max(1, ticks.length - 1)));
  const every = Math.max(1, lies ? across : down);
  const grid = ticks.map((tick) =>
    mark('path', {
      d: pathText(wire(tick)),
      fill: 'none',
      stroke: color,
      'stroke-width': 1,
      opacity: tick === 0 ? 0.6 : 0.15,
    }),
  );
  const scale = ticks.flatMap((tick, i) => {
    if (i % every !== 0) return [];
    const text = numberText(tick);
    return lies
      ? pen.write(text, { x: at(tick), y: plot.y + plot.height + size * (ROOM + 0.6) })
      : pen.write(text, { x: plot.x - size * ROOM, y: at(tick), align: 'right' });
  });
  const skip = Math.max(1, Math.ceil((size * 1.2) / room));
  const names = lies
    ? chart.rows.flatMap(({ label }, row) => {
        const text = row % skip === 0 ? pen.cut(label, left) : '';
        const spot = { x: plot.x - size * ROOM, y: middleOf(row), align: 'right' } as const;
        return text === '' ? [] : pen.write(text, spot);
      })
    : rowNames(chart, turned, pen);
  const drawn = chart.as === 'line' ? lineMarks : pieceMarks;
  return [...grid, ...drawn(chart, turned, pen), ...scale, ...names];
}

/** The chart in a shape of that size, below its title. */
export function chartMarks(
  { chart, text, textLook }: Pick<Shape, 'chart' | 'text' | 'textLook'>,
  { width, height }: Pick<Box, 'width' | 'height'>,
  measure: Measure,
): Mark[] {
  if (chart === undefined) return [];
  const pen = penFor(textLook, measure);
  const edge = pen.size * ROOM;
  const isTitled = text.length > 0 && textLook.unseen !== true && textLook.valign === 'top';
  const title = isTitled
    ? textAround(text, textLook, { x: 0, y: 0, width, height }, measure)
    : undefined;
  const top = title === undefined || textLook.beside.y !== 0 ? edge : title.y + title.height + edge;
  const inner = { x: edge, y: top, width: width - edge * 2, height: height - top - edge };
  if (inner.width < pen.size || inner.height < pen.size) return [];
  const below = legendIn(chart, inner, pen);
  const area = { ...inner, height: inner.height - below.height };
  const drawn =
    chart.as === 'pie' ? pieMarks(chart, area, pen) : plotted(chart, area, pen, textLook.color);
  return [mark('g', { 'pointer-events': 'none' }, [...drawn, ...below.marks])];
}
