import type { MotionKey } from '@meguri-dev/core';
import type { MotionWay } from '@meguri-dev/core/internal';

import type { DiagramWords } from './words';

/** How a value is shown: parts of a whole as a percentage. */
export const sharesOf = (way: MotionWay): { readonly times: number; readonly unit: string } =>
  way === 'opacity' || way === 'scale' || way === 'drawn'
    ? { times: 100, unit: '%' }
    : { times: 1, unit: way === 'turn' || way === 'tiltX' || way === 'tiltY' ? '°' : 'px' };

/** A time in milliseconds, as seconds with two digits after the point. */
export const saidTime = (time: number, words: DiagramWords): string =>
  words.seconds((time / 1000).toFixed(2));
export function saidKey(way: MotionWay, { at, to }: MotionKey, words: DiagramWords): string {
  const { times, unit } = sharesOf(way);
  const value = `${String(Math.round(to * times * 10) / 10)}${unit === 'px' ? '' : unit}`;
  return words.motionKey(`${words.motionWays[way]} ${value}`, saidTime(at, words));
}
