/** A color that turns into another one across a shape. */
import { mark, type Mark } from '../canvas/marks';
import type { Look } from '../model';

/** An id that means the same in every drawing with this gradient. */
export const gradientId = ({ fill = 'none', gradient = 'none', gradientTo }: Look): string =>
  `meguri-${`${fill}-${gradient}-${gradientTo}`.replaceAll(/[^\w-]/gu, '_')}`;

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
