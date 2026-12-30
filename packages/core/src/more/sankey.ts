/** Sankey diagrams: `Coal,Electricity,12.5`. How wide a flow is says how much of it there is. */
import type { Color } from '../brands';
import type { Point } from '../canvas/geometry';
import { endAt, NO_ARROW, TEXT_LOOK, type Shape } from '../model';
import type { Kind, Statement } from './kind';
import { counted, foundIn, linesOf } from './lines';
import { colorsAt, sheetFor } from './sheet';
import { labelIn } from './side';

const FIELD = String.raw`\s*(?:"(?:[^"]|"")*"|[^",\n]*)\s*`;
const ROW = new RegExp(`^(?<from>${FIELD}),(?<to>${FIELD}),(?<label>${FIELD})$`, 'du');
const NUMBER = /^\d+(?:\.\d+)?$/u;
const fieldIn = (text = ''): string =>
  (text.startsWith('"') ? text.slice(1, -1).replaceAll('""', '"') : text)
    .replaceAll(/\s+/gu, ' ')
    .trim();
const field = (value: string, old = ''): string => {
  const said = value.replaceAll('\n', ' ');
  return old.startsWith('"') || /[",]|^\s*%%/u.test(said)
    ? `"${said.replaceAll('"', '""')}"`
    : said;
};
const [HIGH, BAR, APART] = [320, 14, 18];

type Flow = {
  readonly at: number;
  readonly from: string;
  readonly to: string;
  readonly value: number;
};
/** How many steps each one is away from where it begins. Those that nothing comes out of stand at the end. */
function columnsOf(names: readonly string[], flows: readonly Flow[]): Map<string, number> {
  const columns = new Map(names.map((name) => [name, 0]));
  // Again until none goes further, which is after as many times as there are names at the latest
  names.some(() => {
    const further = flows.filter(({ from, to }) => {
      const [now, next] = [columns.get(to) ?? 0, (columns.get(from) ?? 0) + 1];
      if (next > now) columns.set(to, next);
      return next > now;
    });
    return further.length === 0;
  });
  const last = Math.max(...columns.values());
  const starts = new Set(flows.map(({ from }) => from));
  names.forEach((name) => {
    if (!starts.has(name)) columns.set(name, last);
  });
  return columns;
}
/** Takes the flows one after the other, and says of each whether one could come back to where it started with it. */
function circles(): (from: string, to: string) => boolean {
  const next = new Map<string, Set<string>>();
  return (from, to) => {
    // Grows while it is gone through: all that can be come to from the end of this one
    const reached = new Set([to]);
    reached.forEach((name) => {
      next.get(name)?.forEach((one) => {
        reached.add(one);
      });
    });
    next.set(from, (next.get(from) ?? new Set<string>()).add(to));
    return reached.has(from);
  };
}

/** Points on a soft bend, so many that a wide flow has no corners. */
const bentBetween = (from: Point, to: Point): Point[] =>
  [1, 2, 3, 4, 5, 6, 7].map((i) => {
    const t = i / 8;
    const [across, down] = [1.5 * t * (1 - t) + t ** 3, t * t * (3 - 2 * t)];
    return { x: from.x + (to.x - from.x) * across, y: from.y + (to.y - from.y) * down };
  });

export const SANKEY: Kind = {
  header: /^sankey(?:-beta)?\b/iu,
  tell(text, home) {
    const { head, lines, wrong } = linesOf(text, /^sankey(?:-beta)?\b/iu);
    const { draw, join, things, measure } = sheetFor(home);
    const says: Statement[] = [{ at: head.at }];
    const flows: Flow[] = [];
    const isCircle = circles();
    lines.forEach((line) => {
      const row = foundIn(line, ROW);
      if (row === undefined) throw wrong(line);
      const { words, at } = row;
      const [from, to] = [fieldIn(words['from']), fieldIn(words['to'])];
      const value = Number.parseFloat(fieldIn(words['label']));
      flows.push({ at: says.length, from, to, value: value > 0 && value < Infinity ? value : 0 });
      says.push({ at: line.at, words: { from: at('from'), to: at('to'), label: at('label') } });
      if (isCircle(from, to)) throw wrong(line);
    });
    const names = [...new Set(flows.flatMap(({ from, to }) => [from, to]))];
    if (names.length === 0) return { things, says };
    const columns = columnsOf(names, flows);
    const sumOf = (all: readonly Flow[]): number => all.reduce((sum, { value }) => sum + value, 0);
    const sizes = new Map(
      names.map((name) => [
        name,
        Math.max(
          sumOf(flows.filter(({ from }) => from === name)),
          sumOf(flows.filter(({ to }) => to === name)),
        ),
      ]),
    );
    const last = Math.max(...columns.values());
    const stacks = Array.from({ length: last + 1 }, (_, i) =>
      names.filter((name) => columns.get(name) === i),
    );
    const most = Math.max(...stacks.map(({ length }) => length));
    const high = Math.max(HIGH, most * (APART + 12));
    const scale = Math.min(
      ...stacks.map((stack) => {
        const sum = stack.reduce((all, name) => all + (sizes.get(name) ?? 0), 0);
        return (high - (stack.length - 1) * APART) / (sum === 0 ? 1 : sum);
      }),
    );
    const highOf = (name: string): number => Math.max(3, (sizes.get(name) ?? 0) * scale);
    const tops = new Map<string, number>();
    const middle = (name: string): number => (tops.get(name) ?? 0) + highOf(name) / 2;
    // As high as what flows into it, so that few flows cross
    const wish = (name: string): number => {
      const into = flows.filter(({ to }) => to === name);
      const sum = sumOf(into);
      return sum === 0
        ? 0
        : into.reduce((all, { from, value }) => all + middle(from) * value, 0) / sum;
    };
    stacks.forEach((stack) => {
      const sorted = stack.toSorted((a, b) => wish(a) - wish(b));
      const whole = sorted.reduce((sum, name) => sum + highOf(name) + APART, -APART);
      let y = Math.max(0, (high - whole) / 2);
      sorted.forEach((name) => {
        tops.set(name, y);
        y += highOf(name) + APART;
      });
    });
    const longest = Math.max(...names.map((name) => measure(name, { ...TEXT_LOOK, size: 11 })));
    // The names of two columns and the number between them fit
    const wide = BAR + Math.max(170, 2 * Math.min(200, Math.ceil(longest)) + 70);
    const shapes = new Map<string, Shape>();
    const used = new Map<string, number>();
    names.forEach((name, i) => {
      const column = columns.get(name) ?? 0;
      const box = { x: column * wide, y: tops.get(name) ?? 0, width: BAR, height: highOf(name) };
      const { stroke } = colorsAt(i);
      const isLast = column === last && last > 0;
      const beside = {
        beside: { x: isLast ? -1 : 1, y: 0 },
        align: isLast ? 'right' : 'left',
        wraps: false,
        size: 11,
      } as const;
      shapes.set(
        name,
        draw(name, 'rectangle', box, name, { look: { fill: stroke, stroke }, text: beside }),
      );
    });
    const place = (side: string, name: string, size: number): number => {
      const key = `${side} ${name}`;
      const from = used.get(key) ?? 0;
      used.set(key, from + size);
      return (from + size / 2) / highOf(name);
    };
    const keyOf = counted();
    const byPlace = flows.toSorted((a, b) => (tops.get(a.to) ?? 0) - (tops.get(b.to) ?? 0));
    const outs = new Map(
      byPlace.map((flow) => [flow, place('out', flow.from, flow.value * scale)]),
    );
    const flowsIn = flows.toSorted((a, b) => (tops.get(a.from) ?? 0) - (tops.get(b.from) ?? 0));
    const ins = new Map(flowsIn.map((flow) => [flow, place('in', flow.to, flow.value * scale)]));
    flows.forEach((flow) => {
      const [from, to] = [shapes.get(flow.from), shapes.get(flow.to)];
      if (from === undefined || to === undefined) return;
      const [out, into] = [outs.get(flow) ?? 0, ins.get(flow) ?? 0];
      const [y1, y2] = [from.box.y + out * from.box.height, to.box.y + into * to.box.height];
      const fill: Color = colorsAt(names.indexOf(flow.from)).fill;
      const line = join(
        keyOf(`${flow.from} > ${flow.to}`),
        from,
        to,
        String(flow.value),
        {
          from: endAt(from.id, { x: 1, y: out }),
          to: endAt(to.id, { x: 0, y: into }),
          route: 'straight',
          curved: true,
          via: bentBetween({ x: from.box.x + BAR, y: y1 }, { x: to.box.x, y: y2 }),
          start: NO_ARROW,
          end: NO_ARROW,
        },
        { stroke: fill, strokeWidth: Math.max(1, flow.value * scale) },
      );
      const said = says[flow.at];
      if (said !== undefined) says[flow.at] = { ...said, id: line.id };
      things[things.length - 1] = {
        ...line,
        textLook: { ...line.textLook, size: 10, back: undefined },
      };
    });
    // The flows lie behind
    const behind = [...things].toSorted(
      (a, b) => Number(a.kind !== 'line') - Number(b.kind !== 'line'),
    );
    return {
      things: behind,
      says,
      names: new Map([...shapes].map(([name, { id }]) => [id, name])),
    };
  },
  valuesOf: (thing) => ({ label: labelIn(thing) }),
  nameIn(thing) {
    const name = fieldIn(labelIn(thing));
    return name === '' ? undefined : name;
  },
  isNamed: ({ container, shape }) => !container && shape !== 'text',
  write(what, value, old) {
    if (what === 'label') return NUMBER.test(value) ? value : undefined;
    return field(value, old);
  },
  edge: (from, to, label) => `${field(from)},${field(to)},${NUMBER.test(label) ? label : '1'}`,
  isPlotted: true,
};
