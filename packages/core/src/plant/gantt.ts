/** Gantt charts of PlantUML (`@startgantt`): `[Design] lasts 5 days`, `[Build] starts at [Design]'s end`. */
import { cannotRead, readLines } from '../written/lines';
import { saidIn } from './text';

const DAY = 86_400_000;
const DATE = String.raw`(?:the )?(?:\d{4}[-/]\d{1,2}[-/]\d{1,2}|D ?\+ ?\d+)`;
const SPAN = String.raw`(?:\d+ (?:working )?(?:days?|weeks?)(?: and \d+ days?)?)`;
const TASK = String.raw`\[[^\]]+\]`;
const TASK_LINE = new RegExp(
  String.raw`^(?<then>then )?(?<task>${TASK})(?: as (?<alias>${TASK}))?(?: on \{[^}]*\})?(?: (?<rest>.+))?$`,
  'iu',
);
const LASTS = new RegExp(String.raw`^(?:lasts|requires|takes) (?<span>${SPAN})$`, 'iu');
const PLACED = new RegExp(
  String.raw`^(?<what>starts|ends|happens)(?: (?<by>${SPAN}) (?<way>after|before))?(?: at| on)? (?:(?<date>${DATE})|(?<other>${TASK})(?:'s|’s)? (?<side>start|end))$`,
  'iu',
);
const DONE = /^is (?<part>\d+)% complet(?:ed|e|ion)$/iu;
const COLORED = /^is colou?red in (?<fill>#?\w+)(?:\/(?<stroke>#?\w+))?$/iu;
const WEEK = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];
const CLOSED = new RegExp(`^(?<day>${WEEK.join('|')})s? (?:are|is) closed$`, 'iu');
/** They say how the days are shown, or name some of them. */
const ASIDE =
  /^(?:(?:print|project)?scale\b.*|language\b.*|today\b.*|hide\b.*|label\b.*|weeks? starts?\b.*|\S+(?: to \S+)? (?:is|are) (?:colou?red|named|open|closed)\b.*)$/iu;

export type Bar = {
  readonly name: string;
  readonly label: string;
  readonly section: string | undefined;
  /** In days from the first one of the project. `to` is the day after the last one. */
  readonly from: number;
  readonly to: number;
  readonly isMilestone: boolean;
  /** From 0 to 1. */
  readonly done: number | undefined;
  readonly fill: string | undefined;
  readonly stroke: string | undefined;
};
export type Plan = {
  readonly bars: readonly Bar[];
  readonly joins: readonly (readonly [from: string, to: string])[];
  /** The first day of the project in milliseconds, if it has a date. */
  readonly start: number | undefined;
};
type Task = {
  label: string;
  section: string | undefined;
  start?: number;
  end?: number;
  days?: number;
  isMilestone: boolean;
  done?: number;
  fill?: string;
  stroke?: string;
};

const daysIn = (span: string): number =>
  [...span.matchAll(/(?<count>\d+) (?:working )?(?<unit>day|week)/giu)].reduce(
    (sum, { groups }) =>
      sum + Number(groups?.['count']) * (groups?.['unit']?.toLowerCase() === 'week' ? 7 : 1),
    0,
  );
const timeOf = (date: string): number => {
  const [year = 0, month = 1, day = 1] = date.replace(/^the /iu, '').split(/[-/]/u).map(Number);
  return Date.UTC(year, month - 1, day);
};

export function readGantt(text: string): Plan {
  const tasks = new Map<string, Task>();
  const aliases = new Map<string, string>();
  const closed = new Set<number>();
  const joins: [string, string][] = [];
  let project: number | undefined;
  let section: string | undefined;
  let last: string | undefined;

  const nameOf = (written: string): string => {
    const name = written.slice(1, -1).trim();
    return aliases.get(name) ?? name;
  };
  const taskFor = (written: string): Task => {
    const name = nameOf(written);
    const known = tasks.get(name);
    if (known !== undefined) return known;
    const made: Task = { label: saidIn(name), section, isMilestone: false };
    tasks.set(name, made);
    return made;
  };
  const isOpen = (day: number): boolean =>
    project === undefined ||
    closed.size === 0 ||
    closed.size >= WEEK.length ||
    !closed.has(new Date(project + day * DAY).getUTCDay());
  /** So many open days on from a day, or back from it. */
  const onFrom = (day: number, days: number): number => {
    const step = days < 0 ? -1 : 1;
    let [at, left] = [day, Math.abs(days)];
    // oxlint-disable-next-line no-restricted-syntax -- one day after the other, as closed ones do not count
    while (left > 0) {
      if (isOpen(step > 0 ? at : at - 1)) left -= 1;
      at += step;
    }
    return at;
  };
  const firstOpen = (day: number): number => (isOpen(day) ? day : firstOpen(day + 1));
  const spanOf = ({ start, end, days, isMilestone }: Task): readonly [number, number] => {
    const long = days ?? (isMilestone ? 0 : 1);
    if (start !== undefined) return [start, end ?? onFrom(start, long)];
    if (end !== undefined) return [onFrom(end, -long), end];
    const first = isMilestone ? 0 : firstOpen(0);
    return [first, onFrom(first, long)];
  };
  const dayOf = (date: string): number => {
    const later = /^D ?\+ ?(?<days>\d+)$/iu.exec(date)?.groups?.['days'];
    if (later !== undefined) return Number(later);
    const time = timeOf(date);
    project ??= time;
    return Math.round((time - project) / DAY);
  };
  /** `starts 2 days after [A]'s end` */
  const place = (
    task: Task,
    name: string,
    found: Readonly<Record<string, string | undefined>>,
  ): boolean => {
    const { what = '', by, way, date, other, side } = found;
    let at = 0;
    if (date !== undefined) at = dayOf(date);
    else if (other !== undefined) {
      const before = tasks.get(nameOf(other));
      if (before === undefined) return false;
      const [from, to] = spanOf(before);
      at = side?.toLowerCase() === 'start' ? from : to;
      if (side?.toLowerCase() === 'end') joins.push([nameOf(other), name]);
    }
    if (by !== undefined) at = onFrom(at, way === 'before' ? -daysIn(by) : daysIn(by));
    if (what.toLowerCase() === 'ends') task.end = date === undefined ? at : at + 1;
    else task.start = what.toLowerCase() === 'happens' ? at : firstOpen(at);
    if (what.toLowerCase() === 'happens') task.isMilestone = true;
    return true;
  };
  /** `null` when one of the parts between the `and` says nothing that is known. */
  const tell = (task: Task, name: string, rest: string): true | null => {
    // `1 week and 2 days` is one part
    const parts = rest.split(/ and (?!\d+ days?\b)/iu);
    const isKnown = parts.every((part) => {
      const span = LASTS.exec(part)?.groups?.['span'];
      if (span !== undefined) {
        task.days = daysIn(span);
        return true;
      }
      const placed = PLACED.exec(part)?.groups;
      if (placed !== undefined) return place(task, name, placed);
      const done = DONE.exec(part)?.groups?.['part'];
      if (done !== undefined) {
        task.done = Math.min(1, Number(done) / 100);
        return true;
      }
      const color = COLORED.exec(part)?.groups;
      if (color !== undefined) {
        Object.assign(task, { fill: color['fill'], stroke: color['stroke'] });
        return true;
      }
      return /^(?:links to|pauses|displays on|is deleted)\b/iu.test(part);
    });
    return isKnown ? true : null;
  };

  readLines(text, [
    [
      new RegExp(String.raw`^project starts?(?: on| at)? (?<date>${DATE})$`, 'iu'),
      ({ date = '' }) => {
        project = timeOf(date);
      },
    ],
    [
      CLOSED,
      ({ day = '' }) => {
        closed.add(WEEK.indexOf(day.toLowerCase()));
      },
    ],
    [
      /^--+ ?(?<title>.+?) ?--+$/u,
      ({ title = '' }) => {
        section = saidIn(title);
      },
    ],
    [
      new RegExp(String.raw`^(?<from>${TASK}) ?-+(?:\[[^\]]*\]-*)?> ?(?<to>${TASK})$`, 'u'),
      ({ from = '', to = '' }) => {
        const [before, after] = [tasks.get(nameOf(from)), tasks.get(nameOf(to))];
        if (before === undefined || after === undefined) return null;
        [, after.start] = spanOf(before);
        after.start = firstOpen(after.start);
        joins.push([nameOf(from), nameOf(to)]);
        return true;
      },
    ],
    [
      TASK_LINE,
      ({ then, task = '', alias, rest }) => {
        const before = last === undefined ? undefined : tasks.get(last);
        const own = taskFor(task);
        const name = nameOf(task);
        if (alias !== undefined) aliases.set(alias.slice(1, -1).trim(), name);
        if (then !== undefined && before !== undefined && last !== undefined) {
          own.start = firstOpen(spanOf(before)[1]);
          joins.push([last, name]);
        }
        last = name;
        return rest === undefined ? true : tell(own, name, rest);
      },
    ],
    [/^(?:title|caption|header|footer|skinparam|scale)\b.*$/iu, () => undefined],
    [ASIDE, () => undefined],
    [/^!.*$/u, () => undefined],
  ]);
  if (tasks.size === 0) throw cannotRead(1, 'no task');
  const bars = [...tasks].map(([name, task]): Bar => {
    const [from, to] = spanOf(task);
    return {
      name,
      label: task.label,
      section: task.section,
      from,
      to,
      isMilestone: task.isMilestone,
      done: task.done,
      fill: task.fill,
      stroke: task.stroke,
    };
  });
  return { bars, joins, start: project };
}
