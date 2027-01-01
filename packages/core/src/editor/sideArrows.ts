/** The arrows beside what is chosen: a line begins there, and a press adds a shape that is joined with it. */
import { add, middle, turned, type ScreenBox, type ScreenPoint } from '../canvas/geometry';
import { handleAt, type Handle } from '../canvas/handles';
import { mark, type Mark } from '../canvas/marks';
import { toScreen, type View } from '../canvas/view';
import type { Scene } from '../draw/scene';
import { awayFromWay } from '../lines/bends';
import type { Side } from './edits';
import { grip, reachOf } from './grips';
import { isLeftOf, mindOf } from './minds';
import { stackAround } from './stackParts';

/** The frame of the chosen things, on the screen: turned with the shape when it is only one. */
export type Frame = { readonly box: ScreenBox; readonly rotation: number };

const SIDES: readonly { side: Side; handle: Handle; by: ScreenPoint; turn: number }[] = [
  { side: 'n', handle: 'n', by: { x: 0, y: -1 }, turn: 0 },
  { side: 'e', handle: 'e', by: { x: 1, y: 0 }, turn: 90 },
  { side: 's', handle: 's', by: { x: 0, y: 1 }, turn: 180 },
  { side: 'w', handle: 'w', by: { x: -1, y: 0 }, turn: 270 },
];
/** How far beside the frame the arrows stand that begin a line. */
export const AWAY = 24;

/**
 * In an auto layout the ones before and behind stand where these arrows would be, and a press is meant for them. Beside
 * a folded branch stands how many are in it.
 */
function sidesFree(scene: Scene, id: string | undefined): typeof SIDES {
  const thing = scene.family.byId.get(id ?? '');
  if (thing?.kind === 'shape' && thing.collapsed) {
    const root = mindOf(scene.page, id)?.root;
    const folded = root && (isLeftOf(root, thing) ? 'w' : 'e');
    return SIDES.filter(({ side }) => side !== folded);
  }
  const way = thing?.kind === 'shape' ? stackAround(scene.family, thing)?.stack?.way : undefined;
  if (way === undefined) return SIDES;
  return SIDES.filter(({ by }) => (way === 'row' ? by.x : by.y) === 0);
}

/** The lines that end at it, on the screen. An arrow over one would be in the way of its text, and hide its tip. */
const arriving = ({ order, lines }: Scene, view: View, id: string | undefined): ScreenPoint[][] =>
  order
    .filter((thing) => thing.kind === 'line' && thing.to.thing === id)
    .map((line) => (lines.get(line.id)?.points ?? []).map((point) => toScreen(view, point)));

export function sideArrows(
  scene: Scene,
  { view, touch }: { view: View; touch: boolean },
  id: string | undefined,
  { box, rotation }: Frame,
): Mark[] {
  const ways = arriving(scene, view, id);
  const center = middle(box);
  const away = touch ? AWAY + 10 : AWAY;
  return sidesFree(scene, id).flatMap(({ side, handle, by, turn }) => {
    const flat = add(handleAt(box, handle), { x: by.x * away, y: by.y * away });
    const at = turned(flat, center, rotation);
    if (ways.some((points) => awayFromWay(points, at) < reachOf(touch))) return [];
    const arrow = mark('path', {
      d: 'M0 -7 L6 0 H2.5 V7 H-2.5 V0 H-6 Z',
      'data-part': 'side',
      transform: `translate(${at.x.toFixed(1)} ${at.y.toFixed(1)}) rotate(${String(turn + rotation)})`,
    });
    return [grip(at, { 'data-side': side }, touch, arrow)];
  });
}
