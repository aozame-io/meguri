/** The shapes of a Gantt chart: a row for each task under a scale of days, with the name of its section on the left. */
import { NO_COLOR } from '../brands';
import type { Box } from '../canvas/geometry';
import { guessed } from '../draw/text';
import { newShape } from '../file/fresh';
import { TEXT_LOOK, type Shape, type TextLook, type Thing } from '../model';
import { looked, written } from './looked';
import { DAY } from './planDates';
import { readPlan, type Plan, type Task } from './plans';
import { ticksFor } from './planTicks';
import type { SketchLook } from './sketch';
import type { Home } from './things';

/** From one row to the next. */
export const ROW = 32;
const HIGH = 24;
export const SCALE = 28;
const TITLE = 40;
/** How wide all days are together. */
const [NARROWEST, WIDEST] = [560, 1100];
const DAY_WIDE = 28;
/** Days without work are only shown where they can be told from the next ones. */
const LEAST_DAY = 4;
/** In steps, so that the scale rarely changes while a bar is moved. */
function wideFor(span: number): number {
  const usual = DAY_WIDE / DAY;
  const least = Math.min(WIDEST, Math.max(NARROWEST, span * usual)) / span;
  return usual * 2 ** (Math.floor(Math.log2(least / usual) * 2 + 1e-6) / 2);
}
const LOOKS = {
  bar: { fill: '#a5c8f0', stroke: '#1f5fbf' },
  active: { fill: '#dceafb', stroke: '#1f5fbf' },
  done: { fill: '#dfe3e8', stroke: '#7b8794' },
  milestone: { fill: '#f7c948', stroke: '#8d6a00' },
  vert: { fill: '#1f5fbf', stroke: NO_COLOR },
  tick: { fill: NO_COLOR, stroke: '#d1d5db' },
  closed: { fill: '#eceff3', stroke: NO_COLOR },
  band: { fill: '#f5f8fc', stroke: '#d1d5db' },
  otherBand: { fill: '#ffffff', stroke: '#d1d5db' },
  title: { fill: NO_COLOR, stroke: NO_COLOR },
} as const satisfies Readonly<Record<string, SketchLook>>;
const CRITICAL = '#c0303d';

/** How a task looks: critical ones have a red edge, whatever else they are. */
function lookFor(tags: ReadonlySet<string>): SketchLook {
  const kind = (['vert', 'milestone', 'done', 'active'] as const).find((tag) => tags.has(tag));
  const look = LOOKS[kind ?? 'bar'];
  if (!tags.has('crit') || kind === 'vert') return look;
  return { fill: kind === undefined ? '#f8b4ba' : look.fill, stroke: CRITICAL, strokeWidth: 2 };
}
export const isPoint = ({ tags }: Pick<Task, 'tags'>): boolean =>
  tags.has('milestone') || tags.has('vert');

/** Rows in their order: tasks one below the other. A mark that goes through all of them has none. */
export const rowsOf = ({ tasks }: Pick<Plan, 'tasks'>): Task[] =>
  tasks.filter(({ tags }) => !tags.has('vert'));

const shifted = (thing: Thing, by: number): Thing =>
  thing.kind === 'shape' ? { ...thing, box: { ...thing.box, x: thing.box.x - by } } : thing;

export function planThings(text: string, home: Home): Thing[] {
  const { layer, measure = guessed } = home;
  const plan = readPlan(text);
  const { tasks, sections, title, isClosed } = plan;
  if (tasks.length === 0) return [];
  const things: Thing[] = [];
  const draw = (
    key: string,
    form: string,
    box: Box,
    label: string,
    look: SketchLook,
    change: Partial<TextLook> = {},
  ): Shape => {
    const shape = looked(written(newShape(form, layer, box), label, change), look);
    home.name?.(shape.id, key);
    things.push(shape);
    return shape;
  };
  const from = Math.min(...tasks.flatMap((task) => [task.from, task.to]));
  const to = Math.max(from + 1, ...tasks.flatMap((task) => [task.from, task.to]));
  const wide = wideFor(to - from);
  const names = sections.map(({ label }) => measure(label, { ...TEXT_LOOK, bold: true }));
  const left =
    names.length === 0
      ? 0
      : Math.ceil(Math.min(240, Math.max(80, ...names.map((one) => one + 24))));
  const xOf = (time: number): number => Math.round(left + (time - from) * wide);
  const top = title === undefined ? 0 : TITLE;
  const rows = rowsOf(plan);
  const high = Math.max(1, rows.length) * ROW;
  const yOf = (row: number): number => top + SCALE + row * ROW;
  const right = xOf(to);

  if (title !== undefined)
    draw(
      'title',
      'text',
      { x: 0, y: 0, width: right, height: TITLE - 8 },
      title.label,
      LOOKS.title,
      {
        size: 18,
        bold: true,
        align: 'center',
        valign: 'middle',
      },
    );
  // Tasks of a section stand together, as the next one begins where another word for it is
  sections.forEach(({ key, label }, i) => {
    const [first, last] = [
      rows.findIndex(({ section }) => section === i),
      rows.findLastIndex(({ section }) => section === i),
    ];
    if (first === -1) return;
    const box = { x: 0, y: yOf(first), width: right, height: (last - first + 1) * ROW };
    draw(key, 'rectangle', box, label, LOOKS[i % 2 === 0 ? 'band' : 'otherBand'], {
      bold: true,
      align: 'left',
      valign: 'middle',
      wraps: true,
      inset: { ...TEXT_LOOK.inset, left: 8, right: right - left },
    });
  });
  const days = Math.ceil((to - from) / DAY);
  if (DAY * wide >= LEAST_DAY)
    Array.from({ length: days }, (_, i) => from + i * DAY)
      .filter(isClosed)
      .forEach((day) => {
        const x = xOf(day);
        const width = xOf(Math.min(to, day + DAY)) - x;
        draw(
          `closed ${String(day)}`,
          'rectangle',
          { x, y: yOf(0), width, height: high },
          '',
          LOOKS.closed,
        );
      });
  ticksFor({ from, to }, wide, plan).forEach((tick) => {
    const x = xOf(tick.from);
    const width = xOf(tick.to) - x;
    const isWritten = measure(tick.label, { ...TEXT_LOOK, size: 11 }) + 6 <= width;
    draw(
      `tick ${String(tick.from)} ${String(tick.to)}`,
      'rectangle',
      { x, y: top, width, height: SCALE + high },
      isWritten ? tick.label : '',
      LOOKS.tick,
      {
        size: 11,
        align: 'left',
        valign: 'top',
        wraps: false,
        inset: { ...TEXT_LOOK.inset, top: 6, left: 5 },
      },
    );
  });
  const beside = { beside: { x: 1, y: 0 }, align: 'left', wraps: false } as const;
  tasks.forEach((task) => {
    const { key, label, tags } = task;
    const look = lookFor(tags);
    const x = xOf(task.from);
    if (tags.has('vert')) {
      const box = { x: x - 1, y: top + SCALE, width: 2, height: high };
      draw(key, 'rectangle', box, label, look, {
        beside: { x: 0, y: 1 },
        valign: 'top',
        wraps: false,
      });
      return;
    }
    const y = yOf(rows.indexOf(task)) + (ROW - HIGH) / 2;
    if (tags.has('milestone')) {
      const middle = Math.round((x + xOf(task.to)) / 2);
      draw(
        key,
        'rhombus',
        { x: middle - HIGH / 2, y, width: HIGH, height: HIGH },
        label,
        look,
        beside,
      );
      return;
    }
    const end = xOf(task.to);
    const width = Math.max(2, end - x);
    const isInside = measure(label, TEXT_LOOK) + 8 <= width;
    const bar = draw(
      key,
      'rectangle',
      { x: Math.min(x, end), y, width, height: HIGH },
      label,
      look,
      isInside ? { wraps: false } : beside,
    );
    things[things.length - 1] = { ...bar, look: { ...bar.look, rounded: true } };
  });
  // A mark at the very beginning goes over the edge
  const over = Math.min(...things.map((thing) => (thing.kind === 'shape' ? thing.box.x : 0)));
  return over === 0 ? things : things.map((thing) => shifted(thing, over));
}
