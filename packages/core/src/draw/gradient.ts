/** A color that turns into another one across a shape. */
import { NO_COLOR } from '../brands';
import { mark, type Mark } from '../canvas/marks';
import type { Look } from '../model';

/** An id that means the same in every drawing with this gradient. */
export const gradientId = ({ fill = NO_COLOR, gradient = NO_COLOR, gradientTo }: Look): string =>
  `meguri-${`${fill}-${gradient}-${gradientTo}`.replaceAll(/[^\w-]/gu, '_')}`;

const SHINE = 'meguri-shine';
/** Light that falls on the upper half of a shape, on every paper the same. */
export const shineMarks = (d: string): Mark[] => [
  mark('linearGradient', { id: SHINE, x1: 0, y1: 0, x2: 0, y2: 1 }, [
    // With an opacity said beside it, a color is not made another one for dark paper
    mark('stop', { offset: 0, 'stop-color': '#ffffff', 'stop-opacity': 0.7, 'fill-opacity': 1 }),
    mark('stop', { offset: 0.5, 'stop-color': '#ffffff', 'stop-opacity': 0.1, 'fill-opacity': 1 }),
    mark('stop', { offset: 0.5, 'stop-color': '#ffffff', 'stop-opacity': 0, 'fill-opacity': 1 }),
  ]),
  mark('path', { d, fill: `url(#${SHINE})`, 'pointer-events': 'none' }),
];
export function gradientMark(look: Look): Mark {
  const id = gradientId(look);
  const stops = [
    mark('stop', { offset: 0, 'stop-color': look.fill }),
    mark('stop', { offset: 1, 'stop-color': look.gradient }),
  ];
  if (look.gradientTo === 'radial') return mark('radialGradient', { id }, stops);
  const [x1, y1, x2, y2] = {
    north: [0, 1, 0, 0],
    south: [0, 0, 0, 1],
    east: [0, 0, 1, 0],
    west: [1, 0, 0, 0],
  }[look.gradientTo];
  return mark('linearGradient', { id, x1, y1, x2, y2 }, stops);
}
