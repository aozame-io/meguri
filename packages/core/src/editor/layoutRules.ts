/** Where a shape is, how large, and how those in it are laid out, in the words of CSS. */
import { tidy } from '../canvas/marks';
import type { Shape } from '../model';
import type { Stack } from '../stack';
import type { StyledPart } from '../style';

export type Rule = readonly [name: string, value: string | undefined, style?: string | undefined];
export type Named = (what: StyledPart) => string | undefined;

export const px = (value: number): string => (tidy(value) === 0 ? '0' : `${String(tidy(value))}px`);
const FLEX = { start: 'flex-start', center: 'center', end: 'flex-end', between: 'space-between' };
const ITEMS = { start: 'flex-start', center: 'center', end: 'flex-end', baseline: 'baseline' };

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
export function placeRules({ box, anchors, rotation }: Shape, home: Shape): Rule[] {
  return [
    ['position', 'absolute'],
    ...sideRules(['left', 'right'], [box.x, box.width, home.box.width], anchors?.x),
    ...sideRules(['top', 'bottom'], [box.y, box.height, home.box.height], anchors?.y),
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

export const stackRules = (
  { way, gap, wraps, columns, lineGap, padding, align, along }: Stack,
  named: Named,
): Rule[] => [
  ...(way === 'row' && columns !== undefined
    ? ([
        ['display', 'grid'],
        ['grid-template-columns', `repeat(${String(columns)}, minmax(0, 1fr))`],
        ['align-items', ITEMS[align].replace('flex-', '')],
        ['justify-items', along === 'between' ? 'start' : along],
      ] satisfies Rule[])
    : ([
        ['display', 'flex'],
        ['flex-direction', way],
        ['flex-wrap', wraps === true ? 'wrap' : undefined],
        ['align-items', ITEMS[align]],
        ['justify-content', along === 'start' ? undefined : FLEX[along]],
      ] satisfies Rule[])),
  [
    'gap',
    (wraps === true || columns !== undefined) && lineGap !== undefined && lineGap !== gap
      ? `${px(lineGap)} ${px(gap)}`
      : px(gap),
    named('gap'),
  ],
  [
    'padding',
    sides([padding.top, padding.right, padding.bottom, padding.left]),
    // In the order of CSS
    [...new Set([named('down'), named('across')])]
      .filter((name) => name !== undefined)
      .join(', ') || undefined,
  ],
];
