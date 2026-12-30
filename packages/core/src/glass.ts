/** The light at the edges of glass. */
import type { Effect } from './effects';

/** Bright where the light comes from, and half as bright on the other side, along the inside of the edge. */
export function lightsOf({ angle = 0, opacity }: Effect): Effect[] {
  const turn = (angle * Math.PI) / 180;
  const [x, y] = [-Math.sin(turn) * 1.5, Math.cos(turn) * 1.5];
  const light = { as: 'inner', color: '#ffffff', blur: 2, spread: 0 } as const;
  return [
    { ...light, opacity, x, y },
    { ...light, opacity: opacity / 2, x: -x, y: -y },
    { ...light, opacity: opacity / 3, x: 0, y: 0, blur: 12 },
  ];
}
