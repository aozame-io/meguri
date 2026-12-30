/** Radar charts: axes around a middle, and curves through a value on each of them. A point that is dragged gets another number. */
import { NO_COLOR } from '../brands';
import type { Point } from '../canvas/geometry';
import { TEXT_LOOK } from '../model';
import type { Kind, Range, Statement } from './kind';
import { counted, linesOf, type TextLine } from './lines';
import { colorsAt, NO_LOOK, sheetFor, titled } from './sheet';
import { labelIn, middleOf, type Side } from './side';
import { inBrackets, outOfBrackets, shows, titleIn, titleSaid, type Title } from './titles';

const TEXT = String.raw`"(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*'`;
const ID = String.raw`\w(?:[-\w]*\w)?`;
const NUMBER = String.raw`\d+(?:\.\d+)?`;
const NAMED = String.raw`\s*(?<name>${ID})\s*(?<label>\[\s*(?:${TEXT})\s*\])?\s*`;
const AXIS = new RegExp(String.raw`${NAMED}(?:,|$)`, 'duy');
const CURVE = new RegExp(String.raw`${NAMED}\{(?<values>[^}]*)\}\s*(?:,|$)`, 'duy');
const VALUE = new RegExp(
  String.raw`(?:(?<axis>${ID})\s*(?::\s*|\s+))?(?<value>${NUMBER})\s*(?:,|$)`,
  'dgu',
);
const OPTION =
  /^(?:showLegend\s+(?<legend>true|false)|ticks\s+(?<ticks>\d+)|max\s+(?<max>\d+(?:\.\d+)?)|min\s+(?<min>\d+(?:\.\d+)?)|graticule\s+(?<form>circle|polygon))\s*,?\s*/u;
const [RADIUS, AROUND, DOT, LEGEND] = [170, 46, 9, 22];
/** The place on an axis says a value by these two. */
const RING = /^ring (?<min>[\d.]+) (?<max>[\d.]+)$/u;
const DOTTED = /^value \d+ (?<axis>\d+) (?<count>\d+)$/u;

type Named = { readonly at: number; readonly name: string; readonly label: string };
type Curve = Named & {
  readonly values: { readonly at: number; readonly axis: number; readonly value: number }[];
};
const turnOf = (axis: number, count: number): Point => {
  const turn = (axis / count) * 2 * Math.PI - Math.PI / 2;
  return { x: Math.cos(turn), y: Math.sin(turn) };
};
/** All parts of a list that the pattern finds one behind the other. */
function partsIn(
  line: TextLine,
  from: number,
  pattern: RegExp,
): { match: RegExpExecArray; at: (name: string) => Range }[] {
  const found: { match: RegExpExecArray; at: (name: string) => Range }[] = [];
  let next = from;
  // oxlint-disable-next-line no-restricted-syntax -- each part begins where the one before it ends
  while (next < line.said.length) {
    pattern.lastIndex = next;
    const match = pattern.exec(line.said);
    if (match === null) return [];
    const at = (name: string): Range => {
      const [a, b] = match.indices?.groups?.[name] ?? match.indices?.groups?.['name'] ?? [0, 0];
      const isThere = match.groups?.[name] !== undefined;
      return [line.at[0] + (isThere ? a : b), line.at[0] + b];
    };
    found.push({ match, at });
    next = pattern.lastIndex;
  }
  return found;
}
/** The value where a dot stands: how far out it is along its axis. */
function valueAt(dot: Point, axis: number, count: number, side: Side): string | undefined {
  const ring = side.things.find((one) => RING.test(one.told?.key ?? ''));
  if (ring?.kind !== 'shape') return undefined;
  const { min, max } = RING.exec(ring.told?.key ?? '')?.groups ?? {};
  const [least, most] = [Number(min), Number(max)];
  const middle = middleOf(side.boxOf(ring));
  const turn = turnOf(axis, count);
  const far = ((dot.x - middle.x) * turn.x + (dot.y - middle.y) * turn.y) / RADIUS;
  const step = 10 ** Math.floor(Math.log10(Math.max(1e-6, (most - least) / 100)) + 0.5);
  const value = Math.round((least + Math.max(0, far) * (most - least)) / step) * step;
  return String(Number(value.toFixed(6)));
}

const closed = (points: readonly Point[]): Point[] => [...points, ...points.slice(0, 1)];

export const RADAR: Kind = {
  header: /^radar(?:-beta)?\b/iu,
  tell(text, home) {
    const { head, lines, wrong } = linesOf(text, /^radar(?:-beta)?\s*(?::|(?!\S))/iu, {
      block: ['{', '}'],
    });
    const sheet = sheetFor(home);
    const { draw, rule, things, measure } = sheet;
    const says: Statement[] = [{ at: head.at }];
    const [axes, curves]: [Named[], Curve[]] = [[], []];
    const drafts: {
      line: TextLine;
      at: number;
      value: number;
      axis: string | undefined;
      curve: Curve;
      i: number;
    }[] = [];
    const options = new Map<string, string>();
    let title: Title | undefined;
    const read = (line: TextLine): void => {
      const named = titleIn(line, says);
      if (named !== undefined) {
        title = named;
        return;
      }
      const list = /^(?<word>axis|curve)\s+/u.exec(line.said);
      if (list === null) {
        let rest = line.said;
        // oxlint-disable-next-line no-restricted-syntax -- several of them can share a line
        while (rest !== '') {
          const option = OPTION.exec(rest);
          if (option === null) throw wrong(line);
          Object.entries(option.groups ?? {}).forEach(
            ([name, value]: [string, string | undefined]) => {
              if (value !== undefined) options.set(name, value);
            },
          );
          rest = rest.slice(option[0].length);
        }
        says.push({ at: line.at });
        return;
      }
      const isAxis = list.groups?.['word'] === 'axis';
      const parts = partsIn(line, list[0].length, isAxis ? AXIS : CURVE);
      if (parts.length === 0) throw wrong(line);
      parts.forEach(({ match, at }) => {
        const { name = '', label } = match.groups ?? {};
        const one = {
          at: says.length,
          name,
          label: label === undefined ? name : outOfBrackets(label),
        };
        const [from] = at('name');
        const [, to] = at('label');
        const stays = text.slice(from, to);
        says.push({ at: [from, to], words: { label: at('label') }, stays });
        if (isAxis) {
          axes.push(one);
          return;
        }
        const curve: Curve = { ...one, values: [] };
        curves.push(curve);
        const [start] = at('values');
        const values = match.groups?.['values'] ?? '';
        if (values.replaceAll(VALUE, '').trim() !== '') throw wrong(line);
        [...values.matchAll(VALUE)].forEach(({ groups, indices }, i) => {
          const [a = 0, b = 0] = indices?.groups?.['value'] ?? [];
          const place: Range = [start + a, start + b];
          drafts.push({
            line,
            at: says.length,
            value: Number(groups?.['value']),
            axis: groups?.['axis'],
            curve,
            i,
          });
          says.push({ at: place, words: { value: place }, stays: text.slice(...place) });
        });
      });
    };
    lines.forEach(read);
    drafts.forEach(({ line, at, value, axis, curve, i }) => {
      // One too many has no place, and stays in the text
      if (axis === undefined && i >= axes.length && axes.length > 0) return;
      const place = axis === undefined ? i : axes.findIndex(({ name }) => name === axis);
      if (place < 0 || place >= axes.length) throw wrong(line);
      curve.values.push({ at, axis: place, value });
    });
    if (axes.length === 0) return { things, says };
    const most = Math.max(...drafts.map(({ value }) => value), 0);
    const least = Number(options.get('min') ?? 0);
    const max = Math.max(least + 1e-6, Number(options.get('max') ?? (most === 0 ? 1 : most)));
    const ticks = Math.min(32, Math.max(1, Number(options.get('ticks') ?? 5)));
    const beside = Math.ceil(Math.max(...axes.map(({ label }) => measure(label, TEXT_LOOK)))) + 16;
    const width = 2 * (RADIUS + beside);
    const { top, shape } = titled(sheet, title?.label, width);
    if (shape !== undefined) shows(says, title?.at, shape.id);
    const middle = { x: width / 2, y: top + AROUND + RADIUS };
    const spot = (axis: number, far: number): Point => {
      const turn = turnOf(axis, axes.length);
      return { x: middle.x + turn.x * far * RADIUS, y: middle.y + turn.y * far * RADIUS };
    };
    const isRound = options.get('form') !== 'polygon';
    Array.from({ length: ticks }, (_, i) => (ticks - i) / ticks).forEach((far, i) => {
      const r = far * RADIUS;
      const box = { x: middle.x - r, y: middle.y - r, width: 2 * r, height: 2 * r };
      const key = i === 0 ? `ring ${String(least)} ${String(max)}` : `circle ${String(i)}`;
      const look = {
        fill: i === 0 && isRound ? '#f8fafc' : NO_COLOR,
        stroke: isRound ? '#cbd5e1' : NO_COLOR,
      } as const;
      if (isRound || i === 0) draw(key, 'ellipse', box, '', { look });
      if (!isRound)
        rule(`side ${String(i)}`, closed(axes.map((_one, axis) => spot(axis, far))), {
          stroke: '#cbd5e1',
        });
    });
    axes.forEach(({ at, name, label }, i) => {
      rule(`axis ${name}`, [middle, spot(i, 1)], { stroke: '#94a3b8' });
      const { x, y } = spot(i, 1 + 16 / RADIUS);
      const { x: way } = turnOf(i, axes.length);
      const align = Math.abs(way) < 0.1 ? 'center' : way < 0 ? 'right' : 'left';
      const left = { center: x - beside / 2, right: x - beside, left: x }[align];
      const drawn = draw(
        `label ${name}`,
        'text',
        { x: left, y: y - 10, width: beside, height: 20 },
        label,
        {
          look: NO_LOOK,
          text: { align, valign: 'middle', wraps: false },
        },
      );
      shows(says, at, drawn.id);
    });
    const nameOf = counted();
    curves.forEach(({ at, name, label, values }, i) => {
      const { stroke } = colorsAt(i);
      const own = values
        .toSorted((a, b) => a.axis - b.axis)
        .map(({ at: place, axis, value }) => ({
          at: place,
          axis,
          far: Math.min(1, Math.max(0, (value - least) / (max - least))),
        }));
      rule(`curve ${String(i)}`, closed(own.map(({ axis, far }) => spot(axis, far))), {
        stroke,
        strokeWidth: 2,
      });
      own.forEach(({ at: place, axis, far }) => {
        const { x, y } = spot(axis, far);
        const key = `value ${String(i)} ${String(axis)} ${String(axes.length)}`;
        const box = { x: x - DOT / 2, y: y - DOT / 2, width: DOT, height: DOT };
        shows(says, place, draw(key, 'ellipse', box, '', { look: { fill: stroke, stroke } }).id);
      });
      if (options.get('legend') === 'false') return;
      const y = middle.y - RADIUS + i * LEGEND;
      draw(
        `color ${String(i)}`,
        'rectangle',
        { x: width + 10, y: y + 5, width: 12, height: 12 },
        '',
        { look: { fill: stroke, stroke } },
      );
      const box = {
        x: width + 26,
        y,
        width: Math.ceil(measure(label, TEXT_LOOK)) + 10,
        height: LEGEND,
      };
      const drawn = draw(nameOf(`legend ${name}`), 'text', box, label, {
        look: NO_LOOK,
        text: { align: 'left', valign: 'middle', wraps: false },
      });
      shows(says, at, drawn.id);
    });
    return { things, says };
  },
  valuesOf(thing, side) {
    const label = { title: labelIn(thing), label: labelIn(thing) };
    const { axis, count } = DOTTED.exec(thing.told?.key ?? '')?.groups ?? {};
    if (thing.kind !== 'shape' || axis === undefined) return label;
    const value = valueAt(middleOf(side.boxOf(thing)), Number(axis), Number(count), side);
    return value === undefined ? label : { ...label, value };
  },
  write(field, value) {
    if (field === 'title') return titleSaid(value);
    if (field === 'value') return value;
    return value === '' ? undefined : inBrackets(value.replaceAll('\n', ' '));
  },
  isPlotted: true,
};
