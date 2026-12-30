/** How a number of Excel is seen. It has days and percents as plain numbers, and only the style of the cell says what they are. */
import { amountText } from '../cells/amount';
import { MOST_DIGITS, NUMBER_MARKS, type CellLook } from '../cells/look';

export type Style =
  | { readonly as: 'plain' }
  | { readonly as: 'number'; readonly look: CellLook }
  | {
      readonly as: 'time';
      readonly hasDay: boolean;
      readonly hasTime: boolean;
      readonly hasSeconds: boolean;
      /** Between the year, the month and the day. */
      readonly between: string;
      /** Hours that go on after 24. */
      readonly isSpan: boolean;
    };
export const PLAIN: Style = { as: 'plain' };

/** Those that a file names by their number alone. From 27 on they are of Japanese, Chinese and Korean. */
export const KNOWN = new Map<number, string>([
  [1, '0'],
  [2, '0.00'],
  ...[3, 37, 38, 41].map((id): [number, string] => [id, '#,##0']),
  ...[4, 39, 40, 43].map((id): [number, string] => [id, '#,##0.00']),
  [9, '0%'],
  [10, '0.00%'],
  ...[14, 15, 16, 17, 27, 28, 29, 30, 31, 36, 50, 51, 52, 53, 54, 55, 56, 57, 58].map(
    (id): [number, string] => [id, 'yyyy/m/d'],
  ),
  ...[18, 20, 32, 34].map((id): [number, string] => [id, 'h:mm']),
  ...[19, 21, 33, 35].map((id): [number, string] => [id, 'h:mm:ss']),
  [22, 'yyyy/m/d h:mm'],
  [45, 'h:mm:ss'],
  [46, '[h]:mm:ss'],
  [47, 'h:mm:ss'],
]);

export function styleOf(code: string): Style {
  // Only what holds for numbers above zero, without the words in it
  const [first = ''] = code.split(';');
  const words = first.replaceAll(/\\./gu, '').replaceAll(/"[^"]*"/gu, '');
  const isSpan = /\[(?:h+|m+|s+)\]/iu.test(words);
  const bare = words.replaceAll(/\[[^\]]*\]/gu, '').replaceAll(/General|[_*]./giu, '');
  const hasTime = isSpan || /[hs]/iu.test(bare);
  const hasDay =
    /[yde]/iu.test(bare.replaceAll(/0[.\d#?]*e[-+]/giu, '')) || (!hasTime && /m/iu.test(bare));
  if (hasTime || hasDay)
    return {
      as: 'time',
      hasDay: hasDay && !isSpan,
      hasTime,
      hasSeconds: /s/iu.test(words),
      between: /y-m/iu.test(bare) ? '-' : '/',
      isSpan,
    };
  const mark = bare.includes('%')
    ? '%'
    : /^(?:[^#0?]*?)(?<mark>[¥\\$€£])/u.exec(first.replace(/\\(?=[¥$€£])/u, ''))?.groups?.['mark'];
  const number =
    NUMBER_MARKS.find((one) => one === mark) ??
    (/[#0?],[#0?]/u.test(bare) || mark !== undefined ? ',' : undefined);
  if (!/[#0?]/u.test(bare)) return PLAIN;
  // `0.0?`: a place that may stay empty is none that is always there
  const digits = /\.(?<part>0*)(?<more>[#?]*)/u.exec(bare)?.groups;
  if (digits?.['more'] !== undefined && digits['more'] !== '')
    return number === undefined ? PLAIN : { as: 'number', look: { number } };
  return {
    as: 'number',
    look: { number, digits: Math.min(MOST_DIGITS, digits?.['part']?.length ?? 0) },
  };
}

const DAY = 86_400;
const two = (value: number): string => String(value).padStart(2, '0');
/** Days are counted from the end of 1899. Excel has a 29 February in 1900, which there never was. */
function timeText(
  value: number,
  style: Extract<Style, { as: 'time' }>,
  isFrom1904: boolean,
): string {
  const seconds = Math.round(value * DAY);
  const [hours, minutes] = [Math.floor(seconds / 3600), two(Math.floor(seconds / 60) % 60)];
  const clock = (hour: string): string =>
    `${hour}:${minutes}${style.hasSeconds ? `:${two(seconds % 60)}` : ''}`;
  if (style.isSpan) return clock(String(hours));
  if (!style.hasDay) return clock(two(hours % 24));
  const days = Math.floor(seconds / DAY) + (isFrom1904 ? 1462 : 0);
  const date = new Date(Date.UTC(1899, 11, days < 60 ? 31 : 30) + days * DAY * 1000);
  // With a zero before a single digit: so they stand in the right order as texts too
  const day = [
    String(date.getUTCFullYear()).padStart(4, '0'),
    two(date.getUTCMonth() + 1),
    two(date.getUTCDate()),
  ];
  const said = day.join(style.between);
  return style.hasTime ? `${said} ${clock(two(hours % 24))}` : said;
}
/** The last day that Excel knows, in the year 9999. */
const LAST = 2_958_466;

/** The number as it is typed. What its look adds to it stands beside it. The sixteenth digit and those after it are of the machine. */
export function numberText(value: number, style: Style, isFrom1904: boolean): string {
  const plain = String(Number(value.toPrecision(15)));
  if (style.as === 'time')
    return value >= 0 && value < LAST ? timeText(value, style, isFrom1904) : plain;
  if (style.as === 'number' && style.look.number === '%' && !plain.includes('e'))
    return `${amountText(value * 100)}%`;
  return plain;
}
