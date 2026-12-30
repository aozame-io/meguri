/** What is written in a chart, and what its colors stand for. */
import type { Color } from '../brands';
import type { Box } from '../canvas/geometry';
import { mark, type Mark } from '../canvas/marks';
import { chartColor, coloredIn, type Chart } from '../chart';
import { richOf, type TextLook } from '../model';
import { fontOf, lettersIn, type Measure } from './text';
import { lineText } from './textMarks';

/** Between the parts of a chart, in sizes of its letters. */
export const ROOM = 0.5;

type Spot = {
  readonly x: number;
  readonly y: number;
  readonly align?: TextLook['align'];
  readonly color?: Color;
};
export type Pen = {
  readonly size: number;
  readonly widthOf: (text: string) => number;
  /** The text, or as much of it as has room. */
  readonly cut: (text: string, room: number) => string;
  readonly write: (text: string, spot: Spot) => readonly Mark[];
};
export function penFor(own: TextLook, measure: Measure): Pen {
  const look: TextLook = {
    ...own,
    bold: false,
    italic: false,
    underline: false,
    strike: false,
    sideways: false,
    back: undefined,
    edge: undefined,
    letterSpacing: 0,
    lineHeight: 1.2,
    valign: 'middle' as const,
    inset: { top: 0, right: 0, bottom: 0, left: 0 },
  };
  const font = fontOf({ text: '' }, look);
  const widthOf = (text: string): number => measure(text, font);
  return {
    size: look.size,
    widthOf,
    cut(text, room) {
      if (widthOf(text) <= room) return text;
      const letters = lettersIn(text);
      const fits = letters.findLastIndex(
        (_, i) => widthOf(`${letters.slice(0, i).join('')}…`) <= room,
      );
      return fits <= 0 ? '' : `${letters.slice(0, fits).join('')}…`;
    },
    write: (text, { x, y, align = 'center', color = look.color }) =>
      lineText(richOf(text), { ...look, align, color }, { x, y }, measure),
  };
}

/** What each color stands for, in lines below the chart, as many as it takes. */
export function legendIn(chart: Chart, area: Box, pen: Pen): { marks: Mark[]; height: number } {
  const { size } = pen;
  const names = coloredIn(chart);
  if (names.every((name) => name === '')) return { marks: [], height: 0 };
  if (names.length < 2 && chart.as !== 'pie') return { marks: [], height: 0 };
  const [square, apart, high] = [size * 0.8, size, size * 1.5];
  const entries = names.flatMap((name, i) => {
    if (name === '') return [];
    const text = pen.cut(name, Math.max(0, area.width - square * 1.5));
    return [{ text, color: chartColor(chart, i), width: square * 1.5 + pen.widthOf(text) }];
  });
  const lines: (typeof entries)[] = [[]];
  const longOf = (some: typeof entries): number =>
    some.reduce((sum, { width }) => sum + width + apart, -apart);
  entries.forEach((one) => {
    const last = lines.at(-1);
    if (last !== undefined && (last.length === 0 || longOf([...last, one]) <= area.width))
      last.push(one);
    else lines.push([one]);
  });
  // It is there to read the chart, and must not take its place
  const shown = lines.slice(0, Math.max(1, Math.floor((area.height * 0.4) / high)));
  const height = shown.length * high;
  const marks = shown.flatMap((some, row) => {
    const y = area.y + area.height - height + (row + 0.5) * high;
    let x = area.x + (area.width - longOf(some)) / 2;
    return some.flatMap(({ text, color, width }) => {
      const at = x;
      x += width + apart;
      const box = { x: at, y: y - square / 2, width: square, height: square };
      return [
        mark('rect', { ...box, fill: color }),
        ...pen.write(text, { x: at + square * 1.5, y, align: 'left' }),
      ];
    });
  });
  return { marks, height: height + size * ROOM };
}

/** Black or white, whichever is read better on that color. */
export function inkOn(color: string): Color {
  const parts = /^#(..)(..)(..)/u.exec(color)?.slice(1) ?? ['ff', 'ff', 'ff'];
  const [r = 1, g = 1, b = 1] = parts.map((part) => (Number.parseInt(part, 16) / 255) ** 2.2);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b > 0.3 ? '#000000' : '#ffffff';
}
