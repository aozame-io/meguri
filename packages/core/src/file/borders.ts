import { CAPS, JOINS, PLACES, soundBorder, type Border, type Wide } from '../border';
/** The line around a shape in a file, where it is not the usual one. Its style has words of our own for that. */
import { tidy } from '../canvas/marks';
import type { Find } from './find';
import { number, oneOf, partsOf, type Read } from './values';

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
export function borderOf(find: Find): { border?: Border } {
  const border = soundBorder({
    place: oneIn(PLACES, find('meguriLinePlace')),
    cap: oneIn(CAPS, find('meguriLineEnds')),
    join: oneIn(JOINS, find('meguriLineCorners')),
    sides: sidesOf(find('meguriLineSides')),
  });
  return border === undefined ? {} : { border };
}
export const borderIn = ({ place, cap, join, sides }: Border = {}): Record<
  string,
  string | undefined
> => ({
  meguriLinePlace: place,
  meguriLineEnds: cap,
  meguriLineCorners: join,
  meguriLineSides:
    sides &&
    [sides.top, sides.right, sides.bottom, sides.left].map((one) => String(tidy(one))).join(' '),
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
export const readBorder: Read<Border> = (value, at) => {
  const { get } = partsOf(value, at);
  return {
    place: get<Border['place']>('place', oneOf(...PLACES), undefined),
    cap: get<Border['cap']>('cap', oneOf(...CAPS), undefined),
    join: get<Border['join']>('join', oneOf(...JOINS), undefined),
    sides: get<Wide | undefined>('sides', readSides, undefined),
  };
};
