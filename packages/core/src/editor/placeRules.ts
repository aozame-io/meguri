/** Where a shape stands and how large it is, in CSS. */
import type { Wide } from '../border';
import { tidy } from '../canvas/marks';
import type { Shape } from '../model';
import type { Stack } from '../stack';

export type Rule = readonly [name: string, value: string | undefined, style?: string | undefined];

export const px = (value: number): string => (tidy(value) === 0 ? '0' : `${String(tidy(value))}px`);

export const NO_EDGES: Wide = { top: 0, right: 0, bottom: 0, left: 0 };
/** What is left of the room at the four sides when the lines take theirs. */
export const within = (room: Wide, edges: Wide): [number, number, number, number] => [
  Math.max(0, room.top - edges.top),
  Math.max(0, room.right - edges.right),
  Math.max(0, room.bottom - edges.bottom),
  Math.max(0, room.left - edges.left),
];

/** The four sides, as short as CSS has them. */
export function sides(values: readonly [number, number, number, number]): string {
  const [top, right, bottom, left] = values.map(px);
  if (top === bottom && right === left) return top === right ? `${top}` : `${top} ${right}`;
  return [top, right, bottom, left].join(' ');
}

/** Where one side stands in a length: from the end that it moves with. */
const sideRules = (
  [start, end]: readonly [string, string],
  [from, length, whole]: readonly [number, number, number],
  anchor: 'end' | 'both' | 'center' | 'scale' | undefined,
): Rule[] => {
  const rest = px(whole - from - length);
  if (anchor === 'end') return [[end, rest]];
  if (anchor === 'both')
    return [
      [start, px(from)],
      [end, rest],
    ];
  if (anchor === 'scale' && whole > 0) return [[start, `${String(tidy((from / whole) * 100))}%`]];
  if (anchor !== 'center') return [[start, px(from)]];
  const by = tidy(from - whole / 2);
  return [[start, by === 0 ? '50%' : `calc(50% ${by < 0 ? '-' : '+'} ${px(Math.abs(by))})`]];
};
/** Where a shape is held to in what it lies in: from the sides that it moves with. */
export function placeRules({ box, anchors, rotation }: Shape, home: Shape, edges: Wide): Rule[] {
  // CSS counts from within the lines of what it lies in
  const width = home.box.width - edges.left - edges.right;
  const height = home.box.height - edges.top - edges.bottom;
  return [
    ['position', 'absolute'],
    ...sideRules(['left', 'right'], [box.x - edges.left, box.width, width], anchors?.x),
    ...sideRules(['top', 'bottom'], [box.y - edges.top, box.height, height], anchors?.y),
    ['rotate', rotation === 0 ? undefined : `${String(tidy(rotation))}deg`],
  ];
}

const limit = (name: string, value: number | undefined): Rule => [
  name,
  value === undefined ? undefined : px(value),
];
export function sizeRules(shape: Shape, home: Shape | undefined, stack: Stack | undefined): Rule[] {
  const { box, sizing = {}, anchors } = shape;
  const side = (name: 'width' | 'height', axis: 'x' | 'y'): Rule[] => {
    const isAlong = stack !== undefined && (stack.way === 'row') === (name === 'width');
    if (sizing[name] === 'content') return [[name, 'fit-content']];
    if (sizing[name] === 'fill' && isAlong && stack.columns !== undefined)
      return [['justify-self', 'stretch']];
    if (sizing[name] === 'fill' && stack !== undefined)
      return [isAlong ? ['flex', '1'] : ['align-self', 'stretch']];
    const whole = home?.box[name] ?? 0;
    if (stack === undefined && whole > 0) {
      if (anchors?.[axis] === 'both') return [];
      if (anchors?.[axis] === 'scale')
        return [[name, `${String(tidy((box[name] / whole) * 100))}%`]];
    }
    // What does not fit in is not pressed together here
    return [[name, px(box[name])], ...(isAlong ? [['flex-shrink', '0'] as const] : [])];
  };
  return [
    ...side('width', 'x'),
    ...side('height', 'y'),
    limit('min-width', sizing.leastWidth),
    limit('max-width', sizing.mostWidth),
    limit('min-height', sizing.leastHeight),
    limit('max-height', sizing.mostHeight),
  ];
}
