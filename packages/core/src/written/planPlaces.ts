/** Where the tasks of a Gantt chart stand on the page, told in days and rows: what was moved, made wider, taken away or added. */
import { minus, type Box, type Point } from '../canvas/geometry';
import { plain, type Shape, type Thing } from '../model';
import { DAY, HOUR, MINUTE, SECOND } from './planDates';
import { readPlan, type Plan, type Task } from './plans';
import { isPoint, ROW, rowsOf, SCALE } from './planThings';

/** A task on the page. `was` is what the text says of it, and nothing for a new one. */
export type Placed = {
  readonly id: string;
  readonly was: Task | undefined;
  /** For a copy, the one that it was made of. */
  readonly like: Task | undefined;
  readonly label: string;
  readonly from: number;
  readonly to: number;
  /** Whether its beginning was moved, and whether it is as long as before. */
  readonly isMoved: boolean;
  readonly isAsLong: boolean;
  readonly isMilestone: boolean;
  /** The row where it was put, from 0. */
  readonly row: number;
};
const TICK = /^tick (?<from>-?\d+) (?<to>-?\d+)$/u;
const labelIn = (thing: Thing): string =>
  plain(thing.text)
    .split('\n')
    .map((line) => line.replaceAll(/\s+/gu, ' ').trim())
    .join('\n')
    .trim();

/** The scale that a chart is drawn on: a time, where it stands, and how many pixels a millisecond has. */
type Scale = {
  readonly from: number;
  readonly left: number;
  readonly top: number;
  readonly wide: number;
  readonly high: number;
  readonly parent: string | undefined;
};
export function scaleIn(things: readonly Thing[]): Scale | undefined {
  const ticks = things
    .flatMap((thing) => {
      const { from, to } = TICK.exec(thing.told?.key ?? '')?.groups ?? {};
      return thing.kind === 'shape' && from !== undefined && to !== undefined
        ? [{ from: Number(from), to: Number(to), box: thing.box, parent: thing.parent }]
        : [];
    })
    .toSorted((a, b) => a.from - b.from);
  const [first, last] = [ticks[0], ticks.at(-1)];
  if (first === undefined || last === undefined) return undefined;
  const { box } = first;
  const width = last.box.x + last.box.width - box.x;
  if (width <= 0 || box.height <= 0) return undefined;
  const wide = width / (last.to - first.from);
  return {
    from: first.from,
    left: box.x,
    top: box.y,
    wide,
    high: box.height,
    parent: first.parent,
  };
}

const UNITS = [1, SECOND, MINUTE, 5 * MINUTE, 15 * MINUTE, HOUR, 6 * HOUR, DAY, 7 * DAY, 28 * DAY];
/** One step on the scale is no less than this on the screen. */
const LEAST = 1.5;
/** What moves on a chart does so in steps: whole days, unless some task is told in hours. */
function unitFor({ tasks, format }: Plan, wide: number): number {
  const isInDays = tasks.every(({ from, to }) => from % DAY === 0 && to % DAY === 0);
  const least = isInDays
    ? DAY
    : Math.max(format.fine === 1 ? 1 : MINUTE, Math.min(format.fine, DAY));
  return UNITS.find((unit) => unit >= least && unit * wide >= LEAST) ?? 28 * DAY;
}

/** How far one step goes to the side, and one row down, on a chart with these things. */
export function stepOn(text: string, things: readonly Thing[]): Point | undefined {
  const scale = scaleIn(things);
  if (scale === undefined) return undefined;
  const plan = readPlan(text);
  const high = SCALE + Math.max(1, rowsOf(plan).length) * ROW;
  return { x: unitFor(plan, scale.wide) * scale.wide, y: (ROW * scale.high) / high };
}

const middleOf = ({ x, width }: Box): number => x + width / 2;

export type Places = {
  readonly tasks: readonly Placed[];
  /** What the title and the sections say now, by their keys. */
  readonly words: ReadonlyMap<string, { readonly id: string; readonly label: string }>;
  /** Whether the chart on the page is as large as the text makes it. */
  readonly isInSize: boolean;
};
/** `old` are the things that the text makes, with the keys that those on the page have. */
export function placesOf(
  plan: Plan,
  things: readonly Thing[],
  old: readonly Thing[],
): Places | undefined {
  const [now, before] = [scaleIn(things), scaleIn(old)];
  if (now === undefined || before === undefined) return undefined;
  const [byX, byY] = [now.wide / before.wide, now.high / before.high];
  /** A box on the page as it would be on the chart that the text makes. */
  const back = ({ x, y, width, height }: Box): Box => ({
    x: before.left + (x - now.left) / byX,
    y: before.top + (y - now.top) / byY,
    width: width / byX,
    height: height / byY,
  });
  const boxes = new Map(
    old.flatMap((thing) => (thing.kind === 'shape' ? [[thing.told?.key, thing.box] as const] : [])),
  );
  const [known, rows] = [new Map(plan.tasks.map((task) => [task.key, task])), rowsOf(plan)];
  const unit = unitFor(plan, before.wide);
  const stepsOf = (pixels: number): number => Math.round(pixels / before.wide / unit) * unit;
  const timeAt = (x: number): number => before.from + stepsOf(x - before.left);
  const rowAt = ({ y, height }: Box): number =>
    Math.min(
      Math.max(0, rows.length - 1),
      Math.max(0, Math.floor((y + height / 2 - before.top - SCALE) / ROW)),
    );
  const words = new Map<string, { id: string; label: string }>();
  const found = new Set<string>();
  const placed = (shape: Shape, was: Task, box: Box): Placed => {
    const [is, one] = [back(shape.box), box];
    const by = minus(is, one);
    const isMark = isPoint(was);
    const start = stepsOf(isMark ? middleOf(is) - middleOf(one) : by.x);
    const wider = isMark ? 0 : is.width - one.width;
    const longer = Math.abs(wider) < 1 ? 0 : stepsOf(by.x + wider) - start;
    return {
      id: shape.id,
      was,
      like: undefined,
      label: labelIn(shape),
      from: was.from + start,
      to: was.to + start + longer,
      isMoved: start !== 0,
      isAsLong: longer === 0,
      isMilestone: was.tags.has('milestone'),
      row: Math.abs(by.y + (is.height - one.height) / 2) < ROW / 2 ? rows.indexOf(was) : rowAt(is),
    };
  };
  const tasks = things.flatMap((thing): Placed[] => {
    if (thing.kind !== 'shape') return [];
    const key = thing.told?.key ?? '';
    const [task, box] = [known.get(key), boxes.get(key)];
    if (task !== undefined && box !== undefined && !found.has(key)) {
      found.add(key);
      return [placed(thing, task, box)];
    }
    if (task === undefined && boxes.has(key)) {
      words.set(key, { id: thing.id, label: labelIn(thing) });
      return [];
    }
    // Another bar or mark on the chart is a new task. What else somebody puts there only stands there
    const isTask =
      thing.parent === now.parent && (thing.shape === 'rectangle' || thing.shape === 'rhombus');
    if (!isTask || thing.told?.text !== undefined || TICK.test(key)) return [];
    const is = back(thing.box);
    const isMilestone = thing.shape === 'rhombus';
    const from = timeAt(isMilestone ? middleOf(is) : is.x);
    const to = isMilestone ? from : Math.max(from + unit, timeAt(is.x + is.width));
    return [
      {
        id: thing.id,
        was: undefined,
        like: task,
        label: labelIn(thing),
        from,
        to,
        isMoved: true,
        isAsLong: false,
        isMilestone,
        row: rowAt(is),
      },
    ];
  });
  return { tasks, words, isInSize: Math.abs(byX - 1) < 0.01 && Math.abs(byY - 1) < 0.01 };
}
