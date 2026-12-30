/** How a shape is turned in space, in a file. A style has a word of our own for it: around both lines, nearer, and the camera. */
import { soundTilt, TILT_CAMERA, type Tilt } from '../tilt';
import type { Find } from './find';
import { number, partsOf, type Read } from './values';

const TILT = 'meguriTilt';

export const readTilt: Read<Tilt | undefined> = (value, at) => {
  const { get } = partsOf(value, at);
  return soundTilt({
    x: get('x', number, 0),
    y: get('y', number, 0),
    depth: get('depth', number, 0),
    camera: get('camera', number, TILT_CAMERA),
  });
};
export function tiltOf(find: Find): { readonly tilt?: Tilt } {
  const words = find(TILT)?.trim();
  if (words === undefined || words === '') return {};
  const numbers = words.split(/\s+/u).map(Number);
  if (!numbers.every((one) => Number.isFinite(one))) return {};
  const [x = 0, y = 0, depth = 0, camera = TILT_CAMERA] = numbers;
  const tilt = soundTilt({ x, y, depth, camera });
  return tilt === undefined ? {} : { tilt };
}
export const tiltIn = (tilt: Tilt | undefined): Record<string, string | undefined> => ({
  [TILT]: tilt && [tilt.x, tilt.y, tilt.depth, tilt.camera].join(' '),
});
