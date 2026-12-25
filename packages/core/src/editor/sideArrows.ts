/** The arrows beside what is chosen: a line begins there, and a press adds a shape that is joined with it. */
import { add, middle, turned, type Box, type Point } from '../canvas/geometry';
import { handleAt, type Handle } from '../canvas/handles';
import { mark, type Mark } from '../canvas/marks';
import type { Scene } from '../draw/scene';
import type { Side } from './edits';
import { grip } from './grips';
import { stackAround } from './stackParts';

/** The frame of the chosen things, on the screen: turned with the shape when it is only one. */
export type Frame = { readonly box: Box; readonly rotation: number };

const SIDES: readonly { side: Side; handle: Handle; by: Point; turn: number }[] = [
  { side: 'n', handle: 'n', by: { x: 0, y: -1 }, turn: 0 },
  { side: 'e', handle: 'e', by: { x: 1, y: 0 }, turn: 90 },
  { side: 's', handle: 's', by: { x: 0, y: 1 }, turn: 180 },
  { side: 'w', handle: 'w', by: { x: -1, y: 0 }, turn: 270 },
];
/** How far beside the frame the arrows stand that begin a line. */
export const AWAY = 24;

/** In an auto layout the ones before and behind stand where these arrows would be, and a press is meant for them. */
function sidesFree(scene: Scene, id: string | undefined): typeof SIDES {
  const thing = scene.family.byId.get(id ?? '');
  const way = thing?.kind === 'shape' ? stackAround(scene.family, thing)?.stack?.way : undefined;
  if (way === undefined) return SIDES;
  return SIDES.filter(({ by }) => (way === 'row' ? by.x : by.y) === 0);
}

export function sideArrows(
  scene: Scene,
  id: string | undefined,
  { box, rotation }: Frame,
  touch: boolean,
): Mark[] {
  const center = middle(box);
  const away = touch ? AWAY + 10 : AWAY;
  return sidesFree(scene, id).map(({ side, handle, by, turn }) => {
    const flat = add(handleAt(box, handle), { x: by.x * away, y: by.y * away });
    const at = turned(flat, center, rotation);
    const arrow = mark('path', {
      d: 'M0 -7 L6 0 H2.5 V7 H-2.5 V0 H-6 Z',
      'data-part': 'side',
      transform: `translate(${at.x.toFixed(1)} ${at.y.toFixed(1)}) rotate(${String(turn + rotation)})`,
    });
    return grip(at, { 'data-side': side }, touch, arrow);
  });
}
