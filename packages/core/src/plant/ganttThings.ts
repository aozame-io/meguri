import { NO_COLOR, NO_THING, type ThingId } from '../brands';
/** A plan as shapes: a row for each task under a scale of days, and lines from what has to be done before. */
import type { Box } from '../canvas/geometry';
import { endAt, type Shape, type Thing } from '../model';
import type { SketchEdge, SketchLook, SketchNode } from '../written/sketch';
import { linesOf, shapesOf, type Home } from '../written/things';
import type { Bar, Plan } from './gantt';
import { colorIn } from './text';

const DAY = 86_400_000;
const ROW = 36;
const HIGH = 24;
/** For the names, on the left of all bars. */
const NAMES = 180;
const SCALE = 28;
/** All days together are no wider than this, unless a day would be too narrow to be seen. */
const WIDEST = 1100;
const [LEAST, MOST] = [2, 28];
/** From one written day to the next there has to be room for a date. */
const DATE_ROOM = 44;
const STEPS = [1, 2, 7, 14, 28, 56, 91, 182, 364];
const LOOKS = {
  bar: { fill: '#a5c8f0', stroke: '#1f5fbf' },
  done: { fill: '#1f5fbf', stroke: NO_COLOR },
  milestone: { fill: '#1f2937', stroke: '#1f2937' },
  scale: { fill: '#f3f4f6', stroke: '#d1d5db' },
  section: { fill: '#e5e7eb', stroke: NO_COLOR },
  text: { fill: NO_COLOR, stroke: NO_COLOR },
} as const satisfies Readonly<Record<string, SketchLook>>;

type Row = { readonly section: string } | { readonly bar: Bar };
/** The titles of the sections stand in rows of their own, each before its first task. */
const rowsOf = (bars: readonly Bar[]): Row[] =>
  bars.flatMap((bar, i): Row[] => {
    const isNew = bar.section !== undefined && bars[i - 1]?.section !== bar.section;
    return [...(isNew ? [{ section: bar.section }] : []), { bar }];
  });

export function ganttThings({ bars, joins, start }: Plan, home: Home): Thing[] {
  const { layer } = home;
  const first = Math.min(...bars.map(({ from }) => from));
  const days = Math.max(1, ...bars.map(({ to }) => to - first));
  const wide = Math.min(MOST, Math.max(LEAST, WIDEST / days));
  const xOf = (day: number): number => Math.round(NAMES + (day - first) * wide);
  const things: Thing[] = [];
  const draw = (label: string, shape: string, look: SketchLook, box: Box): Shape[] => {
    const node: SketchNode = { id: label, label, shape, group: undefined, look };
    const made = shapesOf(node, layer, box);
    things.push(...made);
    return made;
  };
  const written = (label: string, box: Box, isBold = false): void => {
    const from = things.length;
    draw(label, 'text', LOOKS.text, box);
    const text = things[from];
    if (text?.kind === 'shape')
      things[from] = {
        ...text,
        textLook: { ...text.textLook, align: 'left', valign: 'middle', bold: isBold, wraps: true },
      };
  };

  const step = STEPS.find((one) => one * wide >= DATE_ROOM) ?? 364;
  Array.from({ length: Math.ceil(days / step) }, (_, i) => first + i * step).forEach((day) => {
    const date = start === undefined ? undefined : new Date(start + day * DAY);
    const said =
      date === undefined
        ? String(day + 1)
        : `${String(date.getUTCMonth() + 1)}/${String(date.getUTCDate())}`;
    const x = xOf(day);
    const width = xOf(Math.min(day + step, first + days)) - x;
    draw(said, 'rectangle', LOOKS.scale, { x, y: 0, width, height: SCALE });
  });
  const ids = new Map<string, ThingId>();
  rowsOf(bars).forEach((row, i) => {
    const y = SCALE + 8 + i * ROW;
    if ('section' in row) {
      const width = xOf(first + days);
      draw('', 'rectangle', LOOKS.section, { x: 0, y, width, height: HIGH });
      written(row.section, { x: 6, y, width: NAMES - 12, height: HIGH }, true);
      return;
    }
    const { name, label, from, to, isMilestone, done } = row.bar;
    written(label, { x: 6, y, width: NAMES - 12, height: HIGH });
    const look = {
      ...LOOKS[isMilestone ? 'milestone' : 'bar'],
      ...(row.bar.fill === undefined ? {} : { fill: colorIn(row.bar.fill) }),
      ...(row.bar.stroke === undefined ? {} : { stroke: colorIn(row.bar.stroke) }),
    };
    const x = xOf(from);
    const width = Math.max(2, xOf(to) - x);
    const box = isMilestone
      ? { x: x - HIGH / 2, y, width: HIGH, height: HIGH }
      : { x, y, width, height: HIGH };
    const id = draw('', isMilestone ? 'rhombus' : 'roundedRectangle', look, box)[0]?.id ?? NO_THING;
    ids.set(name, id);
    home.name?.(id, name);
    if (done !== undefined && done > 0 && !isMilestone)
      draw('', 'rectangle', LOOKS.done, { x, y: y + HIGH - 6, width: width * done, height: 6 });
  });
  joins.forEach(([from, to], i) => {
    const [a, b] = [ids.get(from), ids.get(to)];
    if (a === undefined || b === undefined) return;
    const edge: SketchEdge = {
      from,
      to,
      label: '',
      start: 'none',
      end: 'classic',
      look: { stroke: '#6b7280' },
    };
    const ends = [endAt(a, { x: 1, y: 0.5 }), endAt(b, { x: 0, y: 0.5 })] as const;
    const lines = linesOf(edge, { ...home, route: 'orthogonal' }, ends);
    home.nameLine?.(lines[0]?.id ?? NO_THING, i);
    things.push(...lines);
  });
  return things;
}
