/** The colors and lines of a shape. */
import type { Color } from '../brands';
import { LOOK, NO_ARROW, type Arrow, type Look } from '../model';
import { mixed, type Palette } from './colors';
import type { Sheet } from './sheet';
import type { Theme } from './theme';

export type Paints = { readonly palette: Palette; readonly theme: Theme | undefined };

const THEMED = 'Themed';
/** Units of a drawing to an inch: so are those of `.drawio` files, where A4 is 827 wide. */
export const INCH = 100;

/** The dashes of the patterns, in widths of the line. From 9 on they are the same ones, shorter and then longer. */
const DASHES: readonly (readonly number[])[] = [
  [],
  [],
  [6, 3],
  [1, 3],
  [6, 3, 1, 3],
  [6, 3, 1, 3, 1, 3],
  [6, 3, 6, 3, 1, 3],
  [12, 3, 6, 3],
  [12, 3, 6, 3, 6, 3],
];
function dashOf(pattern: number): number[] {
  if (pattern <= 1) return [];
  if (pattern <= 8) return [...(DASHES[pattern] ?? [])];
  if (pattern <= 15) return (DASHES[pattern - 7] ?? []).map((length) => length / 2);
  if (pattern <= 22) return (DASHES[pattern - 14] ?? []).map((length) => length * 2);
  return [3, 3];
}

type Fill = Pick<Look, 'fill' | 'gradient' | 'gradientTo'>;
const NO_FILL: Fill = { fill: undefined, gradient: undefined, gradientTo: 'south' };

const SIDES = ['east', 'south', 'west', 'north'] as const;

function fillOf(sheet: Sheet, { palette, theme }: Paints): Fill {
  const pattern = sheet.number('FillPattern', 1);
  if (pattern === 0) return NO_FILL;
  const said = sheet.text('FillForegnd');
  const isGradient = sheet.number('FillGradientEnabled') === 1;
  if (isGradient) {
    const stops = sheet
      .sections('FillGradient')
      .flatMap(({ rows }) => rows)
      .toSorted((a, b) => a.number('GradientStopPosition') - b.number('GradientStopPosition'))
      .flatMap((stop) => palette(stop.text('GradientStopColor')) ?? []);
    const quarter = Math.round(sheet.number('FillGradientAngle', Math.PI / 2) / (Math.PI / 2));
    const gradientTo = SIDES[((quarter % 4) + 4) % 4] ?? 'south';
    const [first, last] = [stops[0], stops.at(-1)];
    if (first !== undefined)
      return { fill: first, gradient: last === first ? undefined : last, gradientTo };
  }
  if (said === THEMED) {
    const themed = theme?.fill(sheet);
    return { ...NO_FILL, fill: themed?.from ?? '#ffffff', gradient: themed?.to };
  }
  const [front, back] = [palette(said) ?? '#ffffff', palette(sheet.text('FillBkgnd')) ?? '#ffffff'];
  if (pattern === 1) return { ...NO_FILL, fill: front };
  if (pattern >= 25 && pattern <= 40)
    return { fill: front, gradient: back, gradientTo: pattern <= 27 ? 'east' : 'south' };
  // Lines and dots on another color: from afar, a color between the two
  return { ...NO_FILL, fill: mixed(back, front, 0.4) };
}

type Strokes = Pick<Look, 'stroke' | 'strokeWidth' | 'dash'>;
function strokeOf(sheet: Sheet, { palette, theme }: Paints, isLine: boolean): Strokes {
  const themed = theme?.line(sheet, isLine);
  const pattern = sheet.number('LinePattern', themed?.pattern ?? 1);
  const said = sheet.text('LineColor');
  const color = (said === THEMED ? themed?.color : palette(said)) ?? LOOK.stroke;
  const isSeen = pattern !== 0 && sheet.number('LineColorTrans') < 0.99;
  return {
    stroke: isSeen ? color : undefined,
    strokeWidth: Math.max(0.5, sheet.number('LineWeight', themed?.width ?? 0.01) * INCH),
    dash: dashOf(pattern),
  };
}

export function lookOf(sheet: Sheet, paints: Paints, isLine = false): Look {
  const { fill, gradient, gradientTo } = isLine ? NO_FILL : fillOf(sheet, paints);
  const stroke = strokeOf(sheet, paints, isLine);
  const [clear, clearLine] = [sheet.number('FillForegndTrans'), sheet.number('LineColorTrans')];
  const isClear = isLine || fill === undefined ? clearLine : clear;
  // One number for the whole shape: with a line that is not as clear, the filling is mixed with the paper
  const isWhole =
    isLine || fill === undefined || stroke.stroke === undefined || clear === clearLine;
  const faded = (color: Color | undefined): Color | undefined =>
    color === undefined || isWhole || clear === 0 ? color : mixed(color, '#ffffff', clear);
  return {
    ...LOOK,
    ...stroke,
    fill: clear >= 0.99 ? undefined : faded(fill),
    gradient: clear >= 0.99 ? undefined : faded(gradient),
    gradientTo,
    opacity: isWhole && isClear < 0.99 ? 1 - Math.max(0, isClear) : 1,
    shadow: !isLine && sheet.number('ShdwPattern') > 0 && sheet.number('ShapeShdwType') > 0,
  };
}

const HEADS: Readonly<Record<string, readonly [head: string, filled?: false]>> = {
  1: ['open'],
  2: ['blockThin'],
  3: ['open'],
  7: ['classicThin'],
  8: ['classicThin'],
  5: ['classic'],
  9: ['dash'],
  10: ['oval'],
  11: ['diamond'],
  12: ['open'],
  14: ['block', false],
  15: ['block', false],
  16: ['block', false],
  17: ['block', false],
  18: ['block', false],
  19: ['classicThin'],
  20: ['oval', false],
  21: ['diamond', false],
  22: ['diamond', false],
  23: ['cross'],
  24: ['ERone'],
  25: ['ERmandOne'],
  26: ['ERmandOne'],
  27: ['ERmany'],
  28: ['ERoneToMany'],
  29: ['ERzeroToMany', false],
  30: ['ERzeroToOne', false],
  31: ['oval', false],
  32: ['oval', false],
  33: ['oval', false],
  34: ['oval', false],
  35: ['oval'],
  36: ['oval'],
  37: ['oval'],
  38: ['oval'],
  41: ['oval', false],
  42: ['oval'],
  43: ['open'],
  44: ['open'],
  45: ['open'],
};
const SIZES = [3, 4.5, 6, 8, 10, 16, 24];

export function arrowsOf(sheet: Sheet, { theme }: Paints): { start: Arrow; end: Arrow } {
  const themed = theme?.line(sheet, true);
  const arrowAt = (side: 'Begin' | 'End', usual: number | undefined): Arrow => {
    const sign = sheet.number(`${side}Arrow`, usual ?? 0);
    if (sign === 0) return NO_ARROW;
    const [head, filled = true] = HEADS[sign] ?? ['block'];
    return { head, filled, size: SIZES[sheet.number(`${side}ArrowSize`, 2)] ?? 6 };
  };
  return { start: arrowAt('Begin', themed?.begin), end: arrowAt('End', themed?.end) };
}
