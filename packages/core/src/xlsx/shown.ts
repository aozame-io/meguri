/** How a number of Excel is seen. It has days and percents as plain numbers, and only the style of the cell says what they are. */
import { amountText } from '../cells/amount';
import { scan } from './scan';

export type Style =
  | { readonly as: 'plain' }
  | { readonly as: 'percent' }
  /** `mark` is what stands before the number, such as `¥`. */
  | { readonly as: 'grouped'; readonly mark: string }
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
const KNOWN = new Map<number, string>([
  ...[3, 4, 37, 38, 39, 40].map((id): [number, string] => [id, '#,##0']),
  ...[9, 10].map((id): [number, string] => [id, '0%']),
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
  if (bare.includes('%')) return { as: 'percent' };
  const mark =
    /^(?:[^#0?]*?)(?<mark>[¥\\$€£])/u.exec(first.replace(/\\(?=[¥$€£])/u, ''))?.groups?.['mark'] ??
    '';
  return /[#0?],[#0?]/u.test(bare) || mark !== ''
    ? { as: 'grouped', mark: mark === '\\' ? '' : mark }
    : PLAIN;
}

/** The styles of the cells by their number, and whether there are colors or borders. */
export function stylesIn(xml: string): { styles: readonly Style[]; hasLook: boolean } {
  const codes = new Map(KNOWN);
  const styles: Style[] = [];
  let isInCells = false;
  const counts = { fill: 0, border: 0 };
  scan(xml, ({ name, isEnd, isEmpty, attr }) => {
    if (name === 'cellXfs') isInCells = !isEnd && !isEmpty;
    if (isEnd) return;
    if (name === 'numFmt') codes.set(Number(attr('numFmtId')), attr('formatCode') ?? '');
    else if (name === 'xf' && isInCells)
      styles.push(styleOf(codes.get(Number(attr('numFmtId'))) ?? ''));
    else if (name === 'fill' || name === 'border') counts[name] += 1;
  });
  // Every file has two fills and one border that stand for none
  return { styles, hasLook: counts.fill > 2 || counts.border > 1 };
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

/** All digits stay: `1,234.5` where Excel shows `1,235`. The sixteenth and those after it are of the machine. */
export function numberText(value: number, style: Style, isFrom1904: boolean): string {
  const plain = String(Number(value.toPrecision(15)));
  if (style.as === 'time')
    return value >= 0 && value < LAST ? timeText(value, style, isFrom1904) : plain;
  if (plain.includes('e')) return plain;
  if (style.as === 'percent') return `${amountText(value * 100)}%`;
  if (style.as === 'plain') return plain;
  const [whole = '', part] = plain.replace('-', '').split('.');
  const grouped = whole.replaceAll(/\B(?=(?:\d{3})+$)/gu, ',');
  return `${value < 0 ? '-' : ''}${style.mark}${grouped}${part === undefined ? '' : `.${part}`}`;
}
