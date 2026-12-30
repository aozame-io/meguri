/** A shape that is turned in space, with all that lies in it, as a card that is held aslant. It stays flat itself. */
export type Tilt = {
  /** Around the line across its middle, in degrees: more than 0, its upper side goes back. */
  readonly x: number;
  /** Around the line down its middle: more than 0, its right side goes back. */
  readonly y: number;
  /** How far it comes nearer, or goes away with less than 0. It is only seen with a camera. */
  readonly depth: number;
  /** How far away it is looked at from: the nearer, the more its sides run together. 0 for no such effect. */
  readonly camera: number;
};
export const TILT_CAMERA = 800;
export const FLAT: Tilt = { x: 0, y: 0, depth: 0, camera: TILT_CAMERA };
export const FARTHEST_TILT = 5000;
const within = (value: number, least: number, most: number): number =>
  Math.min(most, Math.max(least, value));
const turned = (value: number): number => Math.round((value % 360) * 100) / 100 + 0;
/** Within limits. Nothing when it would look as without. */
export function soundTilt(tilt: Tilt | undefined): Tilt | undefined {
  if (tilt === undefined) return undefined;
  const camera = tilt.camera === 0 ? 0 : within(tilt.camera, 50, FARTHEST_TILT * 4);
  const depth = within(tilt.depth, -FARTHEST_TILT, FARTHEST_TILT);
  const [x, y] = [turned(tilt.x), turned(tilt.y)];
  return x === 0 && y === 0 && depth === 0 ? undefined : { x, y, depth, camera };
}
/** What CSS says for it. `whole`: with what changes nothing, so that one goes over into another. */
export const tiltRule = ({ x, y, depth, camera }: Tilt, whole = false): string =>
  [
    ...(camera === 0 ? [] : [`perspective(${String(camera)}px)`]),
    ...(depth === 0 && !whole ? [] : [`translateZ(${String(depth)}px)`]),
    ...(x === 0 && !whole ? [] : [`rotateX(${String(x)}deg)`]),
    ...(y === 0 && !whole ? [] : [`rotateY(${String(y)}deg)`]),
  ].join(' ');
