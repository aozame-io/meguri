/** Dates and spans of a Gantt chart, all in UTC: a day has 24 hours wherever the chart is read. */
export const SECOND = 1000;
export const MINUTE = 60 * SECOND;
export const HOUR = 60 * MINUTE;
export const DAY = 24 * HOUR;
/** The first of January of 1970 was a Thursday. */
export const weekdayOf = (time: number): number => new Date(time).getUTCDay();

const MONTHS = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];
const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const two = (value: number): string => String(value).padStart(2, '0');

/** What a part of a format stands for: how it is found, what it adds to a date, and how it is written. */
type Part = {
  readonly pattern: string;
  readonly fine: number;
  readonly read: (found: string, date: Fields) => void;
  readonly write: (date: Date) => string;
};
type Fields = {
  year?: number;
  month?: number;
  day?: number;
  hour?: number;
  minute?: number;
  second?: number;
  ms?: number;
  isLate?: boolean;
  time?: number;
};
const numbered = (
  pattern: string,
  field: 'day' | 'hour' | 'minute' | 'second' | 'ms',
  fine: number,
  write: (date: Date) => string,
): Part => ({
  pattern,
  fine,
  read: (found, date) => {
    date[field] = Number(found);
  },
  write,
});
const twelve = (date: Date): number => date.getUTCHours() % 12 || 12;
const months = (names: readonly string[]): Part => ({
  pattern: names.join('|'),
  fine: 30 * DAY,
  read: (found, date) => {
    date.month = names.indexOf(found);
  },
  write: (date) => names[date.getUTCMonth()] ?? '',
});
const month = (pattern: string, write: (date: Date) => string): Part => ({
  pattern,
  fine: 30 * DAY,
  read: (found, date) => {
    date.month = Number(found) - 1;
  },
  write,
});
const half = (names: readonly [string, string]): Part => ({
  pattern: names.join('|'),
  fine: 12 * HOUR,
  read: (found, date) => {
    date.isLate = found === names[1];
  },
  write: (date) => names[date.getUTCHours() < 12 ? 0 : 1],
});
const stamp = (unit: number): Part => ({
  pattern: String.raw`-?\d+`,
  fine: unit,
  read: (found, date) => {
    date.time = Number(found) * unit;
  },
  write: (date) => String(Math.floor(date.getTime() / unit)),
});
const PARTS: Readonly<Record<string, Part>> = {
  YYYY: {
    pattern: String.raw`\d{4}`,
    fine: 365 * DAY,
    read: (found, date) => {
      date.year = Number(found);
    },
    write: (date) => String(date.getUTCFullYear()).padStart(4, '0'),
  },
  YY: {
    pattern: String.raw`\d\d`,
    fine: 365 * DAY,
    read: (found, date) => {
      date.year = Number(found) + (Number(found) > 68 ? 1900 : 2000);
    },
    write: (date) => two(date.getUTCFullYear() % 100),
  },
  MMMM: months(MONTHS),
  MMM: months(MONTHS.map((name) => name.slice(0, 3))),
  MM: month(String.raw`\d\d`, (date) => two(date.getUTCMonth() + 1)),
  M: month(String.raw`\d\d?`, (date) => String(date.getUTCMonth() + 1)),
  DD: numbered(String.raw`\d\d`, 'day', DAY, (date) => two(date.getUTCDate())),
  D: numbered(String.raw`\d\d?`, 'day', DAY, (date) => String(date.getUTCDate())),
  HH: numbered(String.raw`\d\d`, 'hour', HOUR, (date) => two(date.getUTCHours())),
  H: numbered(String.raw`\d\d?`, 'hour', HOUR, (date) => String(date.getUTCHours())),
  hh: numbered(String.raw`\d\d`, 'hour', HOUR, (date) => two(twelve(date))),
  h: numbered(String.raw`\d\d?`, 'hour', HOUR, (date) => String(twelve(date))),
  mm: numbered(String.raw`\d\d`, 'minute', MINUTE, (date) => two(date.getUTCMinutes())),
  m: numbered(String.raw`\d\d?`, 'minute', MINUTE, (date) => String(date.getUTCMinutes())),
  ss: numbered(String.raw`\d\d`, 'second', SECOND, (date) => two(date.getUTCSeconds())),
  s: numbered(String.raw`\d\d?`, 'second', SECOND, (date) => String(date.getUTCSeconds())),
  SSS: numbered(String.raw`\d{3}`, 'ms', 1, (date) =>
    String(date.getUTCMilliseconds()).padStart(3, '0'),
  ),
  A: half(['AM', 'PM']),
  a: half(['am', 'pm']),
  X: stamp(SECOND),
  x: stamp(1),
};

function timeOf(fields: Fields): number {
  const { time, isLate, second = 0, ms = 0, minute = 0 } = fields;
  if (time !== undefined) return time;
  // A day without a year is in this one, as Mermaid has it. A time without a day is on the first of all days
  const hasDay = fields.month !== undefined || fields.day !== undefined;
  const year = fields.year ?? (hasDay ? new Date().getUTCFullYear() : 1970);
  const hour = fields.hour ?? 0;
  const inDay = isLate === undefined ? hour : (hour % 12) + (isLate ? 12 : 0);
  return Date.UTC(year, fields.month ?? 0, fields.day ?? 1, inDay, minute, second, ms);
}

export type DateFormat = {
  /** Nothing for what is not written in just this way. */
  readonly read: (text: string) => number | undefined;
  readonly write: (time: number) => string;
  /** The smallest step from one to the next that it has words for, in milliseconds. */
  readonly fine: number;
};
const TOKENS = /\[(?<said>[^\]]*)\]|YYYY|YY|M{1,4}|DD?|HH?|hh?|mm?|ss?|SSS|A|a|X|x|[\s\S]/gu;
/** Dates as `YYYY-MM-DD HH:mm` tells them. */
export function dateFormat(format: string): DateFormat {
  const parts = [...format.trim().matchAll(TOKENS)].map(
    ({ 0: whole, groups }): Part | string => PARTS[whole] ?? groups?.['said'] ?? whole,
  );
  const known = parts.filter((part) => typeof part !== 'string');
  const pattern = new RegExp(
    `^${parts
      .map((part) =>
        typeof part === 'string'
          ? part.replaceAll(/[\\^$.*+?()[\]{}|/]/gu, String.raw`\$&`)
          : `(${part.pattern})`,
      )
      .join('')}$`,
    'u',
  );
  const write = (time: number): string => {
    const date = new Date(time);
    return parts.map((part) => (typeof part === 'string' ? part : part.write(date))).join('');
  };
  const read = (text: string): number | undefined => {
    const found = pattern.exec(text.trim());
    if (found === null || known.length === 0) return undefined;
    const fields: Fields = {};
    known.forEach((part, i) => {
      part.read(found[i + 1] ?? '', fields);
    });
    const time = timeOf(fields);
    // The 31st of February is no day
    return Number.isFinite(time) && write(time) === text.trim() ? time : undefined;
  };
  return { read, write, fine: Math.min(...known.map(({ fine }) => fine), 365 * DAY) };
}
export const PLAIN_DATE = dateFormat('YYYY-MM-DD');

/** A date that is written in another way than the format of the chart says, if anybody can tell what it is. */
export function looseDate(text: string): number | undefined {
  const {
    year,
    month: ofYear,
    day,
    hour,
    minute,
    second,
  } = /^(?<year>\d{4})[-/](?<month>\d\d?)[-/](?<day>\d\d?)(?:[T ]+(?<hour>\d\d?):(?<minute>\d\d)(?::(?<second>\d\d))?)?$/u.exec(
    text.trim(),
  )?.groups ?? {};
  if (year === undefined) return undefined;
  const all = [year, ofYear, day, hour, minute, second].map((part) => Number(part ?? 0));
  const [y = 0, m = 1, d = 1, h = 0, min = 0, s = 0] = all;
  const isDay = new Date(Date.UTC(y, m - 1, d)).getUTCDate() === d && m <= 12;
  return isDay && h < 25 && min < 60 && s < 60 ? Date.UTC(y, m - 1, d, h, min, s) : undefined;
}

const SPAN = /^(?<count>\d+(?:\.\d+)?)(?<unit>ms|[Mdhmswy])$/u;
const LONG: Readonly<Record<string, number>> = { h: HOUR, m: MINUTE, s: SECOND, ms: 1 };
export type Span = { readonly count: number; readonly unit: string };
export function spanOf(text: string): Span | undefined {
  const { count, unit } = SPAN.exec(text.trim())?.groups ?? {};
  return count === undefined || unit === undefined ? undefined : { count: Number(count), unit };
}
/** So much later. Months and years go by the calendar, and stay in the month that they come to. */
export function later(time: number, { count, unit }: Span): number {
  const long = LONG[unit];
  if (long !== undefined) return time + count * long;
  if (unit === 'd' || unit === 'w') return time + Math.round(count * (unit === 'w' ? 7 : 1)) * DAY;
  const date = new Date(time);
  const at = date.getUTCMonth() + Math.trunc(count * (unit === 'y' ? 12 : 1));
  const last = new Date(Date.UTC(date.getUTCFullYear(), at + 1, 0)).getUTCDate();
  const day = Math.min(date.getUTCDate(), last);
  return Date.UTC(date.getUTCFullYear(), at, day) + (time - Math.floor(time / DAY) * DAY);
}
/** A span in the largest unit that has a whole number for it. */
export function spanText(long: number, isInWeeks = false): string {
  if (isInWeeks && long > 0 && long % (7 * DAY) === 0) return `${String(long / (7 * DAY))}w`;
  if (long % DAY === 0) return `${String(long / DAY)}d`;
  const [unit = 'ms', by = 1] = Object.entries(LONG).find(([, one]) => long % one === 0) ?? [];
  return `${String(Math.round(long / by))}${unit}`;
}

/** The number of the week in the year, where a week begins with that day. */
const weekOf = (date: Date, first: number): number => {
  const begin = Date.UTC(date.getUTCFullYear(), 0, 1);
  const days = Math.floor((date.getTime() - begin) / DAY);
  return Math.floor((days + 7 - ((date.getUTCDay() - first + 7) % 7)) / 7);
};
const SIGNS: Readonly<Record<string, (date: Date) => string>> = {
  Y: (date) => String(date.getUTCFullYear()),
  y: (date) => two(date.getUTCFullYear() % 100),
  m: (date) => two(date.getUTCMonth() + 1),
  B: (date) => MONTHS[date.getUTCMonth()] ?? '',
  b: (date) => (MONTHS[date.getUTCMonth()] ?? '').slice(0, 3),
  d: (date) => two(date.getUTCDate()),
  e: (date) => String(date.getUTCDate()).padStart(2, ' '),
  j: (date) =>
    String(Math.floor((date.getTime() - Date.UTC(date.getUTCFullYear(), 0, 1)) / DAY) + 1).padStart(
      3,
      '0',
    ),
  A: (date) => WEEKDAYS[date.getUTCDay()] ?? '',
  a: (date) => (WEEKDAYS[date.getUTCDay()] ?? '').slice(0, 3),
  u: (date) => String(date.getUTCDay() || 7),
  w: (date) => String(date.getUTCDay()),
  U: (date) => two(weekOf(date, 0)),
  W: (date) => two(weekOf(date, 1)),
  q: (date) => String(Math.floor(date.getUTCMonth() / 3) + 1),
  H: (date) => two(date.getUTCHours()),
  I: (date) => two(twelve(date)),
  M: (date) => two(date.getUTCMinutes()),
  S: (date) => two(date.getUTCSeconds()),
  L: (date) => String(date.getUTCMilliseconds()).padStart(3, '0'),
  p: (date) => (date.getUTCHours() < 12 ? 'AM' : 'PM'),
  '%': () => '%',
};
/** A date as `axisFormat` tells it: `%m/%d`. */
export function axisText(format: string, time: number): string {
  const date = new Date(time);
  return format.replaceAll(
    /%(?<pad>[-_0]?)(?<sign>[A-Za-z%])/gu,
    (whole, pad: string, sign: string) => {
      const said = SIGNS[sign]?.(date);
      if (said === undefined) return whole;
      return pad === '-' ? said.replace(/^[0 ]+(?=\d)/u, '') : said;
    },
  );
}
