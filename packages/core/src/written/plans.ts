/** Reads the Gantt charts of Mermaid: what each line says, and when each task begins and ends. */
import type { DiagramError } from '../file/error';
import { bare, cannotRead } from './lines';
import {
  DAY,
  dateFormat,
  later,
  looseDate,
  PLAIN_DATE,
  spanOf,
  weekdayOf,
  type DateFormat,
} from './planDates';
import { labelOf } from './words';

const TAGS = new Set(['active', 'done', 'crit', 'milestone', 'vert']);
export type Task = {
  /** What no other task in the text is called. */
  readonly key: string;
  readonly label: string;
  /** The line that it stands in, from 0. */
  readonly line: number;
  /** Behind the colon, as somebody wrote it. */
  readonly data: string;
  readonly tags: ReadonlySet<string>;
  readonly id: string | undefined;
  readonly section: number | undefined;
  /** In milliseconds. */
  readonly from: number;
  readonly to: number;
};
type PlanSection = {
  readonly key: string;
  readonly label: string;
  readonly line: number;
};
export type Settings = {
  readonly format: DateFormat;
  readonly axis: string | undefined;
  readonly every: string | undefined;
  /** Whether nobody works on a day. */
  readonly isClosed: (time: number) => boolean;
  readonly isInclusive: boolean;
};
export type Plan = Settings & {
  readonly title: { readonly label: string; readonly line: number } | undefined;
  readonly sections: readonly PlanSection[];
  readonly tasks: readonly Task[];
};
type Read = Omit<Task, 'from' | 'to' | 'key'> & {
  readonly fields: readonly string[];
};

/** The data of a task: its tags, and up to three parts for its name, its beginning and its end. */
export function partsIn(data: string): { tags: string[]; rest: string[] } {
  const all = (/^[^#;]*/u.exec(data)?.[0] ?? '').split(',');
  const first = all.findIndex((part) => !TAGS.has(part.trim()));
  const at = first === -1 ? all.length : first;
  return { tags: all.slice(0, at), rest: all.slice(at) };
}
const WORDS =
  /^(?<word>dateFormat|axisFormat|tickInterval|excludes|includes|title|section|weekday|weekend|todayMarker)\s+(?<rest>\S.*)$/iu;
/** They change nothing in the drawing. */
const ASIDE =
  /^(?:(?:click|call|href)\s.*|accTitle\s*:.*|accDescr\s*:.*|accDescription\s.*|topAxis|%.*)$/iu;
const TASK = /^(?<name>[^:]+):(?<data>.*)$/u;
const HEADER = /^\s*gantt\b/iu;
const NAMES = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];
/** No chart has so many days without work one after the other. */
const MOST_CLOSED = 10_000;
const listed = (text: string): Set<string> =>
  new Set(
    text
      .toLowerCase()
      .split(/[\s,]+/u)
      .filter((word) => word !== ''),
  );

/** The end of a task that began then, when closed days do not count. Nothing when it never comes. */
export function pushed(
  from: number,
  to: number,
  isClosed: Settings['isClosed'],
): number | undefined {
  let [day, end] = [from + DAY, to];
  // oxlint-disable-next-line no-restricted-syntax -- each closed day puts the end off, and there may be another before it
  while (day <= end) {
    if (isClosed(day)) end += DAY;
    if (end - to > MOST_CLOSED * DAY) return undefined;
    day += DAY;
  }
  return end;
}

type Rules = Settings & { readonly hasClosed: boolean };
/** When everything is, where one thing waits for another. */
function scheduled(tasks: readonly Read[], rules: Rules): (readonly [number, number])[] {
  const { format, isInclusive, isClosed, hasClosed } = rules;
  const wrong = ({ line, label, data }: Read): DiagramError =>
    cannotRead(line + 1, `${label}:${data}`);
  // A name that is there twice means the last one
  const places = new Map(tasks.flatMap(({ id }, i) => (id === undefined ? [] : [[id, i]])));
  let automatic = 0;
  tasks.forEach(({ id }, i) => {
    if (id !== undefined) return;
    automatic += 1;
    const name = `task${String(automatic)}`;
    if (!places.has(name)) places.set(name, i);
  });
  const starts: (number | undefined)[] = [];
  const ends: (number | undefined)[] = [];
  const open = new Set<string>();
  const once = (
    all: (number | undefined)[],
    side: string,
    i: number,
    find: () => number | undefined,
  ): number | undefined => {
    const name = `${side} ${String(i)}`;
    // One that waits for itself has no time
    if (all[i] !== undefined || open.has(name)) return all[i];
    open.add(name);
    all[i] = find();
    open.delete(name);
    return all[i];
  };
  const named = (names: string, timeOf: (i: number) => number | undefined): number[] =>
    names.split(' ').flatMap((name) => {
      const place = places.get(name);
      return place === undefined ? [] : (timeOf(place) ?? []);
    });
  const startOf = (i: number): number | undefined =>
    once(starts, 'start', i, () => {
      const task = tasks[i];
      if (task === undefined) return undefined;
      const said = task.fields.at(-2)?.trim();
      if (said === undefined) {
        if (i === 0) throw wrong(task);
        return endOf(i - 1);
      }
      const after = /^after\s+(?<names>[\w -]+)/u.exec(said)?.groups?.['names'];
      if (after !== undefined) {
        const times = named(after, endOf);
        return times.length === 0 ? undefined : Math.max(...times);
      }
      const time = format.read(said) ?? looseDate(said);
      if (time === undefined) throw wrong(task);
      return time;
    });
  const endOf = (i: number): number | undefined =>
    once(ends, 'end', i, () => {
      const task = tasks[i];
      const said = task?.fields.at(-1)?.trim() ?? '';
      const from = startOf(i);
      if (task === undefined || from === undefined) return undefined;
      const until = /^until\s+(?<names>[\w -]+)/u.exec(said)?.groups?.['names'];
      const times = until === undefined ? [] : named(until, startOf);
      if (until !== undefined) return times.length === 0 ? from : Math.min(...times);
      const time = format.read(said);
      const long = spanOf(said);
      if (time === undefined && long === undefined) return from;
      const to = time ?? later(from, long ?? { count: 0, unit: 'd' });
      const end = time !== undefined && isInclusive ? to + DAY : to;
      if (!hasClosed || PLAIN_DATE.read(said) !== undefined) return end;
      const found = pushed(from, end, isClosed);
      if (found === undefined) throw wrong(task);
      return found;
    });
  const spans = tasks.map((_, i) => [startOf(i), endOf(i)] as const);
  // What waits for something that is not there begins with the first of all
  const first = Math.min(...spans.flatMap(([from]) => from ?? []));
  const least = Number.isFinite(first) ? first : 0;
  return spans.map(([from = least, to = from]) => [from, to]);
}

const timed = (task: Read, key: string, span: readonly [number, number] | undefined): Task => {
  const [from, to] = span ?? [0, 0];
  return { ...task, key, from, to };
};
const counted = (): ((name: string) => string) => {
  const counts = new Map<string, number>();
  return (name) => {
    const count = (counts.get(name) ?? 0) + 1;
    counts.set(name, count);
    return count === 1 ? name : `${name}\n${String(count)}`;
  };
};
/** Throws a `DiagramError` with the line that cannot be read. */
export function readPlan(text: string): Plan {
  const lines = bare(text).split('\n');
  const begin = lines.findIndex((line) => line.trim() !== '');
  const tasks: Read[] = [];
  const sections: PlanSection[] = [];
  const said = new Map<string, string>();
  let title: Plan['title'];
  let [isInclusive, isDescribed] = [false, false];
  const sectionKey = counted();
  lines.forEach((whole, line) => {
    const clean = whole.trim();
    if (line === begin) {
      if (clean.replace(HEADER, '').trim() !== '') throw cannotRead(line + 1, clean);
      return;
    }
    if (isDescribed || /^accDescr\s*\{/iu.test(clean)) {
      isDescribed = !clean.includes('}');
      return;
    }
    if (clean === '' || ASIDE.test(clean)) return;
    if (/^inclusiveEndDates$/iu.test(clean)) {
      isInclusive = true;
      return;
    }
    const { word = '', rest = '' } = WORDS.exec(clean)?.groups ?? {};
    if (word.toLowerCase() === 'title') title = { label: labelOf(rest), line };
    else if (word.toLowerCase() === 'section') {
      const label = labelOf(rest);
      sections.push({ key: sectionKey(`section ${label}`), label, line });
    } else if (word === '') {
      const { name = '', data = '' } = TASK.exec(clean)?.groups ?? {};
      const { tags, rest: fields } = partsIn(data);
      if (name.trim() === '' || fields.length > 3 || data.trim() === '')
        throw cannotRead(line + 1, clean);
      const named = fields[0]?.trim();
      tasks.push({
        label: labelOf(name),
        line,
        data,
        tags: new Set(tags.map((tag) => tag.trim())),
        id: fields.length === 3 && named !== '' ? named : undefined,
        section: sections.length === 0 ? undefined : sections.length - 1,
        fields,
      });
    } else {
      const [key, value] = [word.toLowerCase(), rest.replace(/[#;].*$/u, '').trim()];
      // Days are added to those of the lines before, and all else takes the place of what was said
      const isMore = key === 'excludes' || key === 'includes';
      said.set(key, isMore ? `${said.get(key) ?? ''} ${value}` : value);
    }
  });
  const format = dateFormat(said.get('dateformat') ?? 'YYYY-MM-DD');
  const [excludes, includes] = [
    listed(said.get('excludes') ?? ''),
    listed(said.get('includes') ?? ''),
  ];
  const weekend = said.get('weekend')?.toLowerCase() === 'friday' ? [5, 6] : [6, 0];
  const isIn = (days: ReadonlySet<string>, time: number): boolean =>
    days.has(format.write(time).toLowerCase()) || days.has(PLAIN_DATE.write(time));
  const isClosed = (time: number): boolean => {
    if (excludes.size === 0 || isIn(includes, time)) return false;
    const day = weekdayOf(time);
    return (
      (excludes.has('weekends') && weekend.includes(day)) ||
      excludes.has(NAMES[day] ?? '') ||
      isIn(excludes, time)
    );
  };
  const settings = {
    format,
    axis: said.get('axisformat'),
    every: said.get('tickinterval'),
    isClosed,
    isInclusive,
  };
  const spans = scheduled(tasks, { ...settings, hasClosed: excludes.size > 0 });
  const taskKey = counted();
  const all = tasks.map((task, i) =>
    timed(task, taskKey(`task ${task.id ?? task.label}`), spans[i]),
  );
  return { ...settings, title, sections, tasks: all };
}
