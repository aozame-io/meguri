import { BRUSHES, CAPS, JOINS, PLACES, soundBorder, TIP, type Border, type Wide } from '../border';
/** The line around a shape in a file, where it is not the usual one. Its style has words of our own for that. */
import { tidy } from '../canvas/marks';
import { numberOf, type Find } from './find';
import { paintsIn, paintsOf, readPaint } from './paints';
import { list, number, oneOf, partsOf, wrong, type Read } from './values';

const oneIn = <T extends string>(all: readonly T[], value: string | undefined): T | undefined =>
  all.find((one) => one === value);
/** `1 0 2 0`: the top, the right, the bottom and the left. */
function sidesOf(value: string | undefined): Wide | undefined {
  const [top, right, bottom, left] = (value ?? '').split(' ').map(Number);
  const isWhole = [top, right, bottom, left].every((one) => Number.isFinite(one));
  return isWhole
    ? { top: top ?? 0, right: right ?? 0, bottom: bottom ?? 0, left: left ?? 0 }
    : undefined;
}
/** `0 0 0.5 1 1 0`: at which part of the way it is how wide. */
function widthsOf(value: string | undefined): Border['widths'] {
  const all = (value ?? '').split(' ').map(Number);
  if (value === undefined || all.length % 2 !== 0 || !all.every(Number.isFinite)) return undefined;
  return all.flatMap((at, i) => (i % 2 === 0 ? [[at, all[i + 1] ?? 1] as const] : []));
}
function waverOf(value: string | undefined): Border['waver'] {
  const [far = Number.NaN, often = Number.NaN] = (value ?? '').split(' ').map(Number);
  return Number.isFinite(far) && Number.isFinite(often) ? { far, often } : undefined;
}
export function borderOf(find: Find): { border?: Border } {
  const border = soundBorder({
    place: oneIn(PLACES, find('meguriLinePlace')),
    cap: oneIn(CAPS, find('meguriLineEnds')),
    join: oneIn(JOINS, find('meguriLineCorners')),
    sides: sidesOf(find('meguriLineSides')),
    tip: numberOf(find('meguriLineTip'), TIP),
    widths: widthsOf(find('meguriLineWidths')),
    brush: oneIn(BRUSHES, find('meguriLineBrush')),
    waver: waverOf(find('meguriLineWaver')),
    ...paintsOf(find, 'meguriLinePaints'),
  });
  return border === undefined ? {} : { border };
}
const spaced = (all: readonly number[]): string => all.map((one) => String(tidy(one))).join(' ');
export const borderIn = ({
  place,
  cap,
  join,
  sides,
  tip,
  paints,
  widths,
  brush,
  waver,
}: Border = {}): Record<string, string | undefined> => ({
  meguriLineWidths: widths && spaced(widths.flat()),
  meguriLineBrush: brush,
  meguriLineWaver: waver && spaced([waver.far, waver.often]),
  meguriLinePlace: place,
  meguriLineEnds: cap,
  meguriLineCorners: join,
  meguriLineTip: tip === undefined ? undefined : String(tidy(tip)),
  ...paintsIn(paints, 'meguriLinePaints'),
  meguriLineSides: sides && spaced([sides.top, sides.right, sides.bottom, sides.left]),
});

const readSides: Read<Wide> = (value, at) => {
  const { need } = partsOf(value, at);
  return {
    top: need('top', number),
    right: need('right', number),
    bottom: need('bottom', number),
    left: need('left', number),
  };
};
const readWidth: Read<readonly [number, number]> = (value, at) => {
  const [place, part = 1, ...more] = list(number)(value, at);
  if (place === undefined || more.length > 0) throw wrong(at, 'a place and a width');
  return [place, part];
};
const readWaver: Read<NonNullable<Border['waver']>> = (value, at) => {
  const { need } = partsOf(value, at);
  return { far: need('far', number), often: need('often', number) };
};
export const readBorder =
  (image: Read<string | undefined>): Read<Border> =>
  (value, at) => {
    const { get } = partsOf(value, at);
    return {
      place: get<Border['place']>('place', oneOf(...PLACES), undefined),
      cap: get<Border['cap']>('cap', oneOf(...CAPS), undefined),
      join: get<Border['join']>('join', oneOf(...JOINS), undefined),
      sides: get<Wide | undefined>('sides', readSides, undefined),
      tip: get<number | undefined>('tip', number, undefined),
      widths: get<Border['widths']>('widths', list(readWidth), undefined),
      brush: get<Border['brush']>('brush', oneOf(...BRUSHES), undefined),
      waver: get<Border['waver']>('waver', readWaver, undefined),
      paints: get('paints', list(readPaint(image)), []),
    };
  };
