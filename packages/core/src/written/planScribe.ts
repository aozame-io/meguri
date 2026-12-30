/** The text of a Gantt chart with all that was changed on the page. What nobody touched stays as it was written. */
import type { Keyed } from './keys';
import { DAY, HOUR, later, MINUTE, SECOND, spanOf, spanText } from './planDates';
import { placesOf, type Placed, type Places } from './planPlaces';
import { partsIn, pushed, readPlan, type Plan, type Task } from './plans';
import { rowsOf } from './planThings';
import type { Scope, Scribed } from './scribe';

/** A line of the text. `id` is the thing on the page that it tells. */
type Row = { readonly text: string; readonly id: string | undefined };

/** Words that a line cannot begin with when it is to be the name of a task. */
const TAKEN =
  /^(?:(?:title|section|click|call|href|dateFormat|axisFormat|tickInterval|includes|excludes|todayMarker|weekday|weekend|accDescription)\s|gantt\b|topAxis\b|inclusiveEndDates\b|acc(?:Title|Descr)\s*[:{]|\d{4}-\d\d-\d\d|.?%)/iu;
const coded = (sign: string): string => `#${String(sign.codePointAt(0) ?? 32)};`;
const inWords = (label: string): string =>
  label.replaceAll(/#(?=\w+;)|&(?=#?\w+;)|<(?=\/?\w)|\\(?=n)/gu, coded).replaceAll('\n', '<br>');
/** A name that stands before a colon. */
function named(label: string): string {
  const name = inWords(label).replaceAll(':', coded);
  if (name === '') return coded('\u{A0}');
  return TAKEN.test(name) ? `${coded(name)}${name.slice(1)}` : name;
}

/** The data of a task with another part in place of one of its last two. */
function withPart(data: string, side: 'start' | 'end', value: string): string {
  const said = /^[^#;]*/u.exec(data)?.[0] ?? '';
  const { tags, rest } = partsIn(data);
  const kept = (part: string | undefined): string =>
    part === undefined
      ? ` ${value}`
      : (/^\s*/u.exec(part)?.[0] ?? '') +
        value +
        (part.trim() === '' ? '' : (/\s*$/u.exec(part)?.[0] ?? ''));
  const parts =
    side === 'end'
      ? [...rest.slice(0, -1), kept(rest.at(-1))]
      : rest.length < 2
        ? [kept(rest[0]), rest.length === 0 ? ' 0d' : ` ${(rest[0] ?? '').trim()}`]
        : rest.map((part, i) => (i === rest.length - 2 ? kept(part) : part));
  return `${[...tags, ...parts].join(',')}${data.slice(said.length)}`;
}

/** The words for an end: a date where there was one, or else how long it takes. Closed days do not count. */
function endFor(task: Task, to: number, { format, isInclusive, isClosed }: Plan): string {
  const old = partsIn(task.data).rest.at(-1)?.trim() ?? '';
  if (format.read(old) !== undefined) {
    const last = isInclusive ? to - DAY : to;
    if (format.read(format.write(last)) === last) return format.write(last);
  }
  const long = Math.max(0, to - task.from);
  const days = Math.ceil(long / DAY);
  const isOpen = Array.from({ length: days + 1 }, (_, i) => task.from + i * DAY).every(
    (day, i) => i === 0 || !isClosed(day),
  );
  if (isOpen) return spanText(long, spanOf(old)?.unit === 'w');
  const count = Array.from({ length: days }, (_, i) => i + 1).find(
    (one) => (pushed(task.from, task.from + one * DAY, isClosed) ?? 0) >= to,
  );
  return `${String(count ?? days)}d`;
}

/** Those that were put into another row stand there, and all others in the order that they had. */
function ordered(tasks: readonly Placed[], plan: Plan): Placed[] {
  const rows = rowsOf(plan);
  const old = tasks.filter(({ was }) => was !== undefined && !was.tags.has('vert'));
  const rowOf = ({ was }: Placed): number => (was === undefined ? -1 : rows.indexOf(was));
  const isMoved = (one: Placed): boolean => rowOf(one) !== one.row;
  const stay = old.filter((one) => !isMoved(one)).toSorted((a, b) => rowOf(a) - rowOf(b));
  return old
    .filter(isMoved)
    .toSorted((a, b) => a.row - b.row || rowOf(a) - rowOf(b))
    .reduce<Placed[]>((all, one) => all.toSpliced(one.row, 0, one), stay);
}

/** The lines in the order of the page. `isNew` says whether another task stands before some one now. */
function sorted(rows: readonly Row[], places: Places, plan: Plan): Row[] {
  const order = ordered(places.tasks, plan);
  const all = rowsOf(plan);
  const wayOf = ({ was, row }: Placed): number =>
    was === undefined ? 0 : Math.sign(row - all.indexOf(was));
  const moved = (
    now: readonly Row[],
    one: Placed,
    beside: Placed | undefined,
    by: 0 | 1,
  ): Row[] => {
    const line = now.find(({ id }) => id === one.id);
    const rest = now.filter(({ id }) => id !== one.id);
    const at = rest.findIndex(({ id }) => id === beside?.id);
    return line === undefined || beside === undefined || at === -1
      ? [...now]
      : rest.toSpliced(at + by, 0, line);
  };
  // What went down stands behind the one before it, and in its section; what went up before the next one
  const down = order.reduce<Row[]>(
    (now, one, i) => (wayOf(one) > 0 ? moved(now, one, order[i - 1], 1) : now),
    [...rows],
  );
  const up = order
    .toReversed()
    .reduce<Row[]>(
      (now, one, i, back) => (wayOf(one) < 0 ? moved(now, one, back[i - 1], 0) : now),
      down,
    );
  // New ones stand behind the one in their row
  return places.tasks
    .filter(({ was }) => was === undefined)
    .toSorted((a, b) => b.row - a.row)
    .reduce((now, one) => {
      const before = order[Math.min(one.row, order.length - 1)];
      const at = now.findIndex(({ id }) => id !== undefined && id === before?.id);
      const near = now[at]?.text ?? now.findLast(({ text }) => text.trim() !== '')?.text ?? '';
      const indent = at === -1 ? '  ' : (/^\s*/u.exec(near)?.[0] ?? '');
      const tags = one.isMilestone
        ? 'milestone, '
        : ['done', 'active', 'crit']
            .flatMap((tag) => (one.like?.tags.has(tag) === true ? [`${tag}, `] : []))
            .join('');
      const text = `${indent}${named(one.label)} :${tags}${plan.format.write(one.from)}, ${spanText(one.to - one.from)}`;
      return now.toSpliced(at === -1 ? now.length : at + 1, 0, { text, id: one.id });
    }, up);
}

/** The lines with what the title, the sections and the tasks are called now. A line of what is gone goes too. */
function renamedRows(text: string, plan: Plan, { tasks, words }: Places): Row[] {
  const byLine = new Map<number, Row | undefined>();
  const lines = text.split('\n');
  const own = [
    ...(plan.title === undefined ? [] : [{ key: 'title', word: 'title', ...plan.title }]),
    ...plan.sections
      .filter((_, i) => rowsOf(plan).some(({ section }) => section === i))
      .map(({ key, line, label }) => ({ key, line, label, word: 'section' })),
  ];
  own.forEach(({ key, line, label, word }) => {
    const now = words.get(key);
    const old = lines[line] ?? '';
    if (now === undefined || now.label === '') byLine.set(line, undefined);
    else {
      const next = old.replace(
        new RegExp(String.raw`^(\s*${word}\s+).*?(\s*)$`, 'iu'),
        (_, before: string, end: string) => `${before}${inWords(now.label)}${end}`,
      );
      byLine.set(line, { id: now.id, text: now.label === label ? old : next });
    }
  });
  const onPage = new Map(
    tasks.flatMap((one) => (one.was === undefined ? [] : [[one.was.key, one]])),
  );
  plan.tasks.forEach(({ key, line, label }) => {
    const [now, old] = [onPage.get(key), lines[line] ?? ''];
    if (now === undefined) byLine.set(line, undefined);
    else {
      const next = old.replace(
        /^(\s*)[^:]*?(\s*):/u,
        (_, before: string, end: string) => `${before}${named(now.label)}${end}:`,
      );
      byLine.set(line, { id: now.id, text: now.label === label ? old : next });
    }
  });
  return lines.flatMap((line, i): Row[] => {
    if (!byLine.has(i)) return [{ text: line, id: undefined }];
    const row = byLine.get(i);
    return row === undefined ? [] : [row];
  });
}

const DATA = /:(?<data>.*)$/u;
const withData = (row: Row, data: string): Row => ({
  ...row,
  text: row.text.replace(DATA, () => `:${data}`),
});
/** The first task of all has to say when it begins: there is none before it. */
function begun(rows: readonly Row[], { tasks }: Places, { format }: Plan): Row[] {
  const byId = new Map(tasks.map((one) => [one.id, one]));
  const first = rows.findIndex(({ id }) => id !== undefined && byId.has(id));
  const from = byId.get(rows[first]?.id ?? '')?.from ?? 0;
  const row = rows[first];
  const data = DATA.exec(row?.text ?? '')?.groups?.['data'] ?? '';
  return row === undefined || partsIn(data).rest.length > 1
    ? [...rows]
    : rows.with(first, withData(row, withPart(data, 'start', format.write(from))));
}
const textOf = (rows: readonly Row[]): string => rows.map(({ text }) => text).join('\n');
/** The first task whose time is not the one that it has on the page, said in another way. */
function mended(
  rows: readonly Row[],
  wanted: ReadonlyMap<string, Placed>,
  done: Set<string>,
): Row[] | 'not to be told' | undefined {
  const plan = readPlan(textOf(rows));
  const found = plan.tasks
    .map((task) => ({ task, now: wanted.get(rows[task.line]?.id ?? '') }))
    .find(({ task, now }) => {
      if (now === undefined || done.has(now.id)) return false;
      const isLong = spanOf(partsIn(task.data).rest.at(-1) ?? '') !== undefined;
      return now.from !== task.from || (!(now.isAsLong && isLong) && now.to !== task.to);
    });
  if (found?.now === undefined) return undefined;
  const { task, now } = found;
  done.add(now.id);
  const fine = [DAY, HOUR, MINUTE, SECOND].find((unit) => unit <= plan.format.fine) ?? 1;
  const start = plan.format.write(now.from);
  // A chart that is told in hours alone has no words for the next day
  if (Math.abs((plan.format.read(start) ?? Infinity) - now.from) >= fine * 31)
    return 'not to be told';
  const data = now.from === task.from ? task.data : withPart(task.data, 'start', start);
  const from = now.from === task.from ? task.from : (plan.format.read(start) ?? now.from);
  const old = partsIn(data).rest.at(-1)?.trim() ?? '';
  const long = spanOf(old);
  const isLong = long !== undefined && (now.isAsLong || later(from, long) === now.to);
  const end = isLong ? data : withPart(data, 'end', endFor({ ...task, data, from }, now.to, plan));
  return rows.map((row) => (row.id === now.id ? withData(row, end) : row));
}

export type Planned = Scribed & { readonly isInSize: boolean };
/** `old` is what the text tells. */
export function planned(text: string, { things }: Scope, old: Keyed): Planned | undefined {
  const plan = readPlan(text);
  const places = placesOf(plan, things, old.things);
  if (places === undefined || places.tasks.length === 0) return undefined;
  let rows = begun(sorted(renamedRows(text, plan, places), places, plan), places, plan);
  const all = rowsOf(plan);
  const isOther =
    places.tasks.length !== plan.tasks.length ||
    places.tasks.some(
      ({ was, row }) => was === undefined || (all.includes(was) && all.indexOf(was) !== row),
    );
  // When others stand before them, or something is gone, all stay at their time. Else those that wait for one go with it
  const wanted = new Map(
    places.tasks
      .filter(({ isMoved, isAsLong }) => isOther || isMoved || !isAsLong)
      .map((one) => [one.id, one]),
  );
  const done = new Set<string>();
  // oxlint-disable-next-line no-restricted-syntax -- each change can move the tasks after it
  for (
    let next = mended(rows, wanted, done);
    next !== undefined;
    next = mended(rows, wanted, done)
  ) {
    if (next === 'not to be told') return { text, keys: keysOf(places), isInSize: places.isInSize };
    rows = next;
  }
  const now = readPlan(textOf(rows));
  if (now.tasks.length !== places.tasks.length) return undefined;
  const keys = new Map<string, string>(
    things.flatMap(({ id, told }) => (told === undefined ? [] : [[id, told.key ?? '']])),
  );
  places.tasks.forEach(({ id }) => {
    keys.delete(id);
  });
  [...now.tasks, ...now.sections].forEach(({ line, key }) => {
    const id = rows[line]?.id;
    if (id !== undefined) keys.set(id, key);
  });
  return { text: textOf(rows), keys, isInSize: places.isInSize };
}
/** The keys that all have when nothing of the change can be told. */
function keysOf({ tasks, words }: Places): Map<string, string> {
  return new Map([
    ...tasks.flatMap(({ id, was }): [string, string][] =>
      was === undefined ? [] : [[id, was.key]],
    ),
    ...[...words].map(([key, { id }]): [string, string] => [id, key]),
  ]);
}
