/** Frames whose content moves while the screens are tried, as a long page does under a finger. */
import type { ThingId } from '../brands';
import { add, minus, type Box, type Point } from '../canvas/geometry';
import { cutBox, framesOf } from '../draw/cutting';
import { doesMask } from '../draw/masks';
import { boundsOf, type Scene } from '../draw/scene';
import { seenIn } from '../draw/seeing';
import type { Page, Shape, Thing } from '../model';
import { around, withInner, type Family } from '../shapes/place';

export const NOWHERE: Point = { x: 0, y: 0 };

/** Only what is cut off can come into sight. A frame that is turned stays still. */
const doesScroll = ({ clips, scrolls, collapsed, rotation }: Shape): boolean =>
  clips === true && scrolls !== undefined && !collapsed && rotation === 0;
/** The ids of the frames of a page that are made to scroll. */
export const scrollingOn = ({ things }: Pick<Page, 'things'>): ThingId[] =>
  things.flatMap((thing: Thing) => (thing.kind === 'shape' && doesScroll(thing) ? [thing.id] : []));

/** Whether a thing stays where it is while that frame scrolls: itself, or something that it lies in, does. */
export function staysIn(family: Family, id: string, frame: string): boolean {
  const thing = family.byId.get(id);
  let stays = false;
  // oxlint-disable-next-line no-restricted-syntax -- stops at the frame, on the way out
  for (const one of thing === undefined ? [] : [thing, ...around(family, thing)]) {
    if (one.id === frame) return stays;
    if (one.kind !== 'shape') continue;
    // What stays in a frame goes along with that one
    if (doesScroll(one)) stays = false;
    if (one.stays === true) stays = true;
  }
  return false;
}

/** How large the content of a frame is, from its corner; nothing when all of it is seen already. */
export function contentOf(
  scene: Scene,
  id: ThingId,
): { readonly width: number; readonly height: number } | undefined {
  const shape = scene.placed.get(id)?.shape;
  const frame = boundsOf(scene, id);
  if (shape === undefined || frame === undefined || !doesScroll(shape)) return undefined;
  let { width, height } = frame;
  const { padding = { right: 0, bottom: 0 } } = shape.stack ?? {};
  const inside = withInner(scene.family, [id]);
  inside.delete(id);
  inside.forEach((one) => {
    if (staysIn(scene.family, one, id)) return;
    const box = cutBox(scene, one, boundsOf(scene, one), { counts: (outer) => inside.has(outer) });
    if (box === undefined) return;
    const { x, y } = minus(box, frame);
    if (shape.scrolls !== 'down') width = Math.max(width, x + box.width + padding.right);
    if (shape.scrolls !== 'across') height = Math.max(height, y + box.height + padding.bottom);
  });
  return width > frame.width || height > frame.height ? { width, height } : undefined;
}

/** A screen with its frames as far as they are scrolled. */
export function scrolledScreen(scene: Scene, screen: ThingId, scrolledBy: (id: ThingId) => Point) {
  // What the screen itself lies in is not there while it is tried
  const inside = withInner(scene.family, [screen]);
  // What it cuts moves along with it
  const isMaskHere = (one: ThingId): boolean => {
    const thing = scene.family.byId.get(one);
    return thing !== undefined && doesMask(scene.family, thing);
  };
  const how = {
    counts: (id: ThingId) => inside.has(id),
    shiftOf: (frame: ThingId, id: ThingId) =>
      isMaskHere(frame) || staysIn(scene.family, id, frame)
        ? NOWHERE
        : minus(NOWHERE, scrolledBy(frame)),
  };
  return {
    /** How far a thing is moved by what scrolls around it. */
    shiftOf: (id: ThingId): Point =>
      framesOf(scene, id, how).reduce(
        (sum, { shape }) => add(sum, how.shiftOf(shape.id, id)),
        NOWHERE,
      ),
    markOf: seenIn(scene, how),
    /** What is seen of a thing now; nothing when all of it is cut off. */
    seenBox: (id: ThingId): Box | undefined => cutBox(scene, id, boundsOf(scene, id), how),
  };
}
