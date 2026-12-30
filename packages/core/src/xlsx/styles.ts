/** The styles of a workbook: for each number that a cell has, how its number is seen, its color and its lines. */
import { Color, sure } from '../brands';
import type { CellLook } from '../cells/look';
import { lookOf } from '../cells/looks';
import { partsOf, twoDigits } from '../draw/dark';
import { scan, type Tag } from './scan';
import { KNOWN, styleOf, type Style } from './shown';

export type CellStyle = {
  readonly style: Style;
  readonly look: CellLook | undefined;
  /** Its letters are bold, or have a color: a table of ours has none of it. */
  readonly hasLetters: boolean;
};

/** The colors of a theme, in the order that the cells count them. */
const THEMED = [
  'lt1',
  'dk1',
  'lt2',
  'dk2',
  ...[1, 2, 3, 4, 5, 6].map((at) => `accent${String(at)}`),
];
function themeIn(xml: string): ReadonlyMap<number, string> {
  const found = new Map<number, string>();
  let slot = -1;
  scan(xml, ({ name, isEnd, attr }) => {
    if (THEMED.includes(name)) slot = isEnd ? -1 : THEMED.indexOf(name);
    else if (slot >= 0 && !isEnd && !found.has(slot)) {
      const value = name === 'sysClr' ? attr('lastClr') : name === 'srgbClr' ? attr('val') : '';
      if (/^[\dA-F]{6}$/iu.test(value ?? '')) found.set(slot, `#${value ?? ''}`.toLowerCase());
    }
  });
  return found;
}
/** Lighter above 0, and darker below. */
function tinted(color: string, tint: number): string {
  const rgb = partsOf(color)?.rgb ?? [];
  const parts = rgb.map((one) => (tint < 0 ? one * (1 + tint) : one + (1 - one) * tint));
  return `#${parts.map((one) => twoDigits(Math.max(0, one))).join('')}`;
}
function colorIn({ attr }: Tag, theme: ReadonlyMap<number, string>): Color | undefined {
  const given = /^[\dA-F]{8}$/iu
    .exec(attr('rgb') ?? '')?.[0]
    .slice(2)
    .toLowerCase();
  const color = given === undefined ? theme.get(Number(attr('theme') ?? -1)) : `#${given}`;
  const tint = Number(attr('tint') ?? 0);
  if (color === undefined) return undefined;
  const isTinted = tint !== 0 && tint >= -1 && tint <= 1;
  return sure(Color, isTinted ? tinted(color, tint) : color);
}

const SIDES = new Set(['top', 'right', 'bottom', 'left']);
export function stylesIn(xml: string, themeXml: string): readonly CellStyle[] {
  const theme = themeIn(themeXml);
  const codes = new Map(KNOWN);
  const fills: (Color | undefined)[] = [];
  const borders: string[] = [];
  const letters: boolean[] = [];
  const styles: CellStyle[] = [];
  let list = '';
  let isSolid = false;
  const see = (tag: Tag): void => {
    const { name, attr } = tag;
    if (name === 'numFmt') codes.set(Number(attr('numFmtId')), attr('formatCode') ?? '');
    else if (list === 'fills') {
      if (name === 'fill') fills.push(undefined);
      else if (name === 'patternFill') isSolid = attr('patternType') === 'solid';
      else if (name === 'fgColor' && isSolid) fills[fills.length - 1] = colorIn(tag, theme);
    } else if (list === 'borders') {
      if (name === 'border') borders.push('');
      else if (SIDES.has(name) && (attr('style') ?? 'none') !== 'none')
        borders[borders.length - 1] += name.slice(0, 1);
    } else if (list === 'fonts') {
      if (name === 'font') letters.push(false);
      else if (
        ['b', 'i', 'u', 'strike'].includes(name) &&
        !['0', 'false'].includes(attr('val') ?? '')
      )
        letters[letters.length - 1] = true;
      else if (name === 'color' && attr('rgb') !== undefined && attr('rgb') !== 'FF000000')
        letters[letters.length - 1] = true;
    } else if (list === 'cellXfs' && name === 'xf') {
      const style = styleOf(codes.get(Number(attr('numFmtId'))) ?? '');
      const [fill, sides] = [
        fills[Number(attr('fillId'))],
        borders[Number(attr('borderId'))] ?? '',
      ];
      styles.push({
        style,
        look: lookOf({
          ...(style.as === 'number' && style.look),
          ...(fill !== undefined && { fill }),
          ...(sides !== '' && {
            lines: ['t', 'r', 'b', 'l'].filter((s) => sides.includes(s)).join(''),
          }),
        }),
        hasLetters: letters[Number(attr('fontId'))] === true,
      });
    }
  };
  scan(xml, (tag) => {
    const { name, isEnd, isEmpty } = tag;
    if (['fills', 'borders', 'fonts', 'cellXfs', 'cellStyleXfs', 'dxfs'].includes(name))
      list = isEnd || isEmpty ? '' : name;
    else if (!isEnd) see(tag);
  });
  return styles;
}
