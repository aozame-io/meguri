/** Frames whose content moves while the screens are tried, as a long page does under a finger. */
import { minus, type Box, type Point } from '../canvas/geometry';
import { cutBox, cutting } from '../draw/cutting';
import { boundsOf, type Scene } from '../draw/scene';
import type { Page, Shape, Thing } from '../model';
import { withInner } from '../shapes/place';

export const NOWHERE: Point = { x: 0, y: 0 };

/** Only what is cut off can come into sight. A frame that is turned stays still. */
const doesScroll = ({ clips, scrolls, collapsed, rotation }: Shape): boolean =>
  clips === true && scrolls !== undefined && !collapsed && rotation === 0;
/** The ids of the frames of a page that are made to scroll. */
export const scrollingOn = ({ things }: Pick<Page, 'things'>): string[] =>
  things.flatMap((thing: Thing) => (thing.kind === 'shape' && doesScroll(thing) ? [thing.id] : []));

/** How large the content of a frame is, from its corner; nothing when all of it is seen already. */
export function contentOf(
  scene: Scene,
  id: string,
): { readonly width: number; readonly height: number } | undefined {
  const shape = scene.placed.get(id)?.shape;
  const frame = boundsOf(scene, id);
  if (shape === undefined || frame === undefined || !doesScroll(shape)) return undefined;
  let { width, height } = frame;
  const { padding = { right: 0, bottom: 0 } } = shape.stack ?? {};
  const inside = withInner(scene.family, [id]);
  inside.delete(id);
  for (const one of inside) {
    const box = cutBox(scene, one, boundsOf(scene, one), { counts: (outer) => inside.has(outer) });
    if (box === undefined) continue;
    const { x, y } = minus(box, frame);
    if (shape.scrolls !== 'down') width = Math.max(width, x + box.width + padding.right);
    if (shape.scrolls !== 'across') height = Math.max(height, y + box.height + padding.bottom);
  }
  return width > frame.width || height > frame.height ? { width, height } : undefined;
}

/** A screen with its frames as far as they are scrolled. */
export function scrolledScreen(scene: Scene, screen: string, scrolledBy: (id: string) => Point) {
  // What the screen itself lies in is not there while it is tried
  const inside = withInner(scene.family, [screen]);
  const how = {
    counts: (id: string) => inside.has(id),
    shiftOf: (id: string) => minus(NOWHERE, scrolledBy(id)),
  };
  return {
    markOf: cutting(scene, scene.wholeOf, how),
    /** What is seen of a thing now; nothing when all of it is cut off. */
    seenBox: (id: string): Box | undefined => cutBox(scene, id, boundsOf(scene, id), how),
  };
}
