/** How far two boxes are from each other, side by side or one in the other. */
import { holdsBox, middle, overlaps, type Box, type Point } from './geometry';

export type Side = 'left' | 'right' | 'top' | 'bottom';
export type Gap = {
  /** The side of the first box that it begins at. */
  readonly side: Side;
  readonly from: Point;
  readonly to: Point;
  readonly length: number;
};

const right = ({ x, width }: Box): number => x + width;
const bottom = ({ y, height }: Box): number => y + height;

function gapAt(side: Side, start: number, end: number, across: number): Gap[] {
  const length = Math.abs(end - start);
  if (length < 1e-6) return [];
  const isAcross = side === 'left' || side === 'right';
  const at = (along: number): Point =>
    isAcross ? { x: along, y: across } : { x: across, y: along };
  return [{ side, from: at(start), to: at(end), length }];
}

/** The middle of what two stretches have in common, or else of the first. */
function shared([a, b]: readonly [number, number], [c, d]: readonly [number, number]): number {
  const [from, to] = [Math.max(a, c), Math.min(b, d)];
  return from < to ? (from + to) / 2 : (a + b) / 2;
}

/**
 * The gaps between two boxes: those along the axes on which they stand beside each other. For boxes that lie over each
 * other these are the ways from edge to edge, so that one in the other shows how far in it lies.
 */
export function gapsBetween(one: Box, other: Box): Gap[] {
  if (overlaps(one, other)) {
    const { x, y } = middle(holdsBox(one, other) ? other : one);
    return [
      ...gapAt('left', one.x, other.x, y),
      ...gapAt('right', right(one), right(other), y),
      ...gapAt('top', one.y, other.y, x),
      ...gapAt('bottom', bottom(one), bottom(other), x),
    ];
  }
  const y = shared([one.y, bottom(one)], [other.y, bottom(other)]);
  const x = shared([one.x, right(one)], [other.x, right(other)]);
  return [
    ...(right(other) <= one.x ? gapAt('left', one.x, right(other), y) : []),
    ...(right(one) <= other.x ? gapAt('right', right(one), other.x, y) : []),
    ...(bottom(other) <= one.y ? gapAt('top', one.y, bottom(other), x) : []),
    ...(bottom(one) <= other.y ? gapAt('bottom', bottom(one), other.y, x) : []),
  ];
}
