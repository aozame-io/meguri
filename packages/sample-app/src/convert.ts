/** A value of one kind as one of another, for data that is there already when its field changes. */
import type { Field, Library } from './tables';
import { NO, YES } from './words';

/** As a person reads it: also with wide digits, signs of money, and commas. */
const plain = (text: string): string => text.normalize('NFKC').trim();
const DAY =
  /^(?<year>\d{4})[-/.年](?<month>\d{1,2})[-/.月](?<day>\d{1,2})日?(?:[T ](?<hour>\d{1,2}):(?<minute>\d{2}).*)?$/u;
const YESES = new Set(['true', '1', 'yes', 'はい', '○', YES.toLowerCase()]);
const NOES = new Set(['false', '0', 'no', 'いいえ', '×', NO.toLowerCase()]);

function asNumber(text: string, isWhole: boolean): string | undefined {
  const bare = text.replaceAll(/[\s,¥$円]/gu, '');
  if (!/^-?\d+(?:\.\d+)?$/u.test(bare)) return undefined;
  return isWhole && !Number.isInteger(Number(bare)) ? undefined : String(Number(bare));
}
function asDay(text: string, hasTime: boolean): string | undefined {
  const {
    year = '',
    month = '',
    day = '',
    hour = '0',
    minute = '00',
  } = DAY.exec(text)?.groups ?? {};
  const date = `${year}-${month.padStart(2, '0')}-${day.padStart(2, '0')}`;
  const time = `${hour.padStart(2, '0')}:${minute}`;
  const read = new Date(`${date}T${time}Z`);
  // The 31st of a month without one would be read as the day after
  if (Number.isNaN(read.getTime()) || !read.toISOString().startsWith(date)) return undefined;
  return hasTime ? `${date}T${time}` : date;
}
function asYesNo(text: string): string | undefined {
  const word = text.toLowerCase();
  if (YESES.has(word)) return 'true';
  return NOES.has(word) ? 'false' : undefined;
}

export type Turn = {
  readonly was: Field;
  readonly is: Field;
  /** The tables as they were, and as they will be. */
  readonly before: Library;
  readonly after: Library;
};
/** The value in its new kind, or nothing where it does not fit. */
export function converted(value: string, { was, is, before, after }: Turn): string | undefined {
  if (value === '') return '';
  const name = before.choicesOf(was).find((one) => one.value === value)?.title;
  if (is.asks === 'row') {
    const choices = after.choicesOf(is);
    const said = name ?? value;
    // A number says the row itself, and a text what it is called
    const found =
      (was.asks === 'number' ? choices.find((one) => one.value === value) : undefined) ??
      choices.find(({ title }) => plain(title) === plain(said));
    return found?.value;
  }
  if (is.asks === 'number') {
    if (was.asks === 'yesNo') return value === 'true' ? '1' : '0';
    return asNumber(plain(value), is.isWhole);
  }
  if (is.asks === 'yesNo') return asYesNo(plain(value));
  if (is.asks === 'date' || is.asks === 'time') return asDay(plain(value), is.asks === 'time');
  if (was.asks === 'yesNo') return value === 'true' ? YES : NO;
  return name ?? (was.asks === 'time' ? value.replace('T', ' ') : value);
}
