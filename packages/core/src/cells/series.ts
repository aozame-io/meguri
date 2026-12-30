/** What follows on cells when they are pulled on: the next number, day, weekday or name with a number, or the same again. */
import { amountIn, amountText } from './amount';
import { isFormula } from './cells';

/** Lists that begin anew at their end. */
const ROUNDS: readonly (readonly string[])[] = [
  ['月', '火', '水', '木', '金', '土', '日'],
  ['月曜', '火曜', '水曜', '木曜', '金曜', '土曜', '日曜'],
  ['月曜日', '火曜日', '水曜日', '木曜日', '金曜日', '土曜日', '日曜日'],
  ['周一', '周二', '周三', '周四', '周五', '周六', '周日'],
  ['星期一', '星期二', '星期三', '星期四', '星期五', '星期六', '星期日'],
  ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'],
  ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'],
  ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'],
  [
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
  ],
  ['Q1', 'Q2', 'Q3', 'Q4'],
  Array.from({ length: 12 }, (_, at) => `${String(at + 1)}月`),
];

/** The text for a cell so many places after the first of those that are pulled on. */
type Next = (at: number) => string;
/** The step from each to the next one, when it is the same all along. A single one goes on by `alone`. */
function stepOf(values: readonly number[], alone: number): number | undefined {
  const [first = 0, second] = values;
  if (second === undefined) return alone;
  const step = second - first;
  const isEven = values.every((value, i) => Math.abs(value - first - step * i) < 1e-9);
  return isEven ? step : undefined;
}

function inRound(texts: readonly string[]): Next | undefined {
  const [first = ''] = texts;
  const round = ROUNDS.find((one) => texts.every((text) => one.includes(text)));
  if (round === undefined) return undefined;
  const count = round.length;
  const from = round.indexOf(first);
  const step = texts.length === 1 ? 1 : (round.indexOf(texts[1] ?? '') - from + count) % count;
  const next: Next = (at) => round[(from + step * at) % count] ?? '';
  return texts.every((text, i) => text === next(i)) ? next : undefined;
}

const DAY =
  /^(?:(?<year>\d{4})(?<by>[-/.年]))?(?<month>\d{1,2})(?<then>[-/.月])(?<day>\d{1,2})(?<end>日?)$/u;
const MS = 86_400_000;
function dayIn(text: string) {
  const { year, by, month = '', then = '', day = '', end = '' } = DAY.exec(text)?.groups ?? {};
  if (month === '' || (by !== undefined && by !== (then === '月' ? '年' : then))) return undefined;
  if ((then === '月') !== (end === '日')) return undefined;
  // `1-2` and `1.5` may be anything
  if (year === undefined && then !== '/' && then !== '月') return undefined;
  // The year after a leap year, as nobody said which one it is
  const [y, m, d] = [Number(year ?? 2001), Number(month) - 1, Number(day)];
  const date = new Date(Date.UTC(y, m, d));
  if (y < 100 || date.getUTCMonth() !== m || date.getUTCDate() !== d) return undefined;
  const isPadded = month.startsWith('0') || day.startsWith('0');
  const written = (at: Date): string => {
    const [on, of] = [at.getUTCMonth() + 1, at.getUTCDate()].map((value) =>
      String(value).padStart(isPadded ? 2 : 1, '0'),
    );
    const before = year === undefined ? '' : `${String(at.getUTCFullYear())}${by ?? ''}`;
    return `${before}${on ?? ''}${then}${of ?? ''}${end}`;
  };
  return { y, m, d, days: date.getTime() / MS, written };
}
function byDays(texts: readonly string[]): Next | undefined {
  const days = texts.map(dayIn);
  const [first] = days;
  const known = days.filter((day) => day !== undefined);
  if (first === undefined || known.length < days.length) return undefined;
  const isAlone = known.length === 1;
  const step = stepOf(
    known.map((day) => day.days),
    1,
  );
  if (step !== undefined) return (at) => first.written(new Date((first.days + step * at) * MS));
  // The same day of each month, or of each year. The 31st is the last day of a shorter one
  const months = stepOf(
    known.map(({ y, m }) => y * 12 + m),
    1,
  );
  if (isAlone || months === undefined) return undefined;
  const next: Next = (at) => {
    const month = first.m + months * at;
    const last = new Date(Date.UTC(first.y, month + 1, 0)).getUTCDate();
    return first.written(new Date(Date.UTC(first.y, month, Math.min(first.d, last))));
  };
  return texts.every((text, i) => text === next(i)) ? next : undefined;
}

/** `7`, `1,200`, `¥80`: the next ones have the same signs around them. */
function byNumbers(texts: readonly string[]): Next | undefined {
  const values = texts.map(amountIn);
  const known = values.filter((value) => value !== undefined);
  if (known.length < values.length) return undefined;
  const [first = 0] = known;
  // One number alone is meant to stay as it is
  const step = stepOf(known, 0);
  if (step === undefined) return undefined;
  const {
    before = '',
    number = '',
    after = '',
  } = /^(?<before>[-+]?[^\d.]?)(?<number>[\d.,]+)(?<after>.*)$/u.exec(texts[0] ?? '')?.groups ?? {};
  const digits = Math.max(...texts.map((text) => /\.(?<part>\d+)/u.exec(text)?.[1]?.length ?? 0));
  const isGrouped = texts.some((text) => text.includes(','));
  const isPlain = number === '' || /e/iu.test(after);
  return (at) => {
    if (step === 0) return texts[at % texts.length] ?? '';
    const value = first + step * at;
    if (isPlain) return amountText(value);
    const seen = Math.abs(after.startsWith('%') ? value * 100 : value).toFixed(digits);
    const [whole = '', part] = seen.split('.');
    const said = isGrouped ? whole.replaceAll(/\B(?=(?:\d{3})+$)/gu, ',') : whole;
    const mark = before.replace(/^[-+]/u, '');
    return `${value < 0 ? '-' : ''}${mark}${said}${part === undefined ? '' : `.${part}`}${after}`;
  };
}

/** `WBS-009`, `第1回`: the last number in it goes on, with as many digits. */
function byNames(texts: readonly string[]): Next | undefined {
  const parts = texts.map((text) =>
    /^(?<before>.*?)(?<number>\d{1,12})(?<after>\D*)$/su.exec(text),
  );
  const [first] = parts;
  const { before = '', number = '', after = '' } = first?.groups ?? {};
  const isAlike = parts.every(
    (part) => part?.groups?.['before'] === before && part.groups['after'] === after,
  );
  if (first === null || !isAlike) return undefined;
  const step = stepOf(
    parts.map((part) => Number(part?.groups?.['number'])),
    1,
  );
  if (step === undefined) return undefined;
  const width = number.startsWith('0') ? number.length : 1;
  return (at) =>
    `${before}${String(Math.max(0, Number(number) + step * at)).padStart(width, '0')}${after}`;
}

/** What goes on after these texts. Sums are moved along by whoever puts them in, and are the same ones here. */
export function seriesOf(texts: readonly string[]): Next {
  const again: Next = (at) => texts[at % texts.length] ?? '';
  if (texts.some((text) => text === '' || isFormula(text))) return again;
  return inRound(texts) ?? byDays(texts) ?? byNumbers(texts) ?? byNames(texts) ?? again;
}
