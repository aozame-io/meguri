/** The screens of a page, each with all that is seen on it lying in it, as the elements of a page do. */
import { minus, type Box } from '../canvas/geometry';
import type { Scene } from '../draw/scene';
import { isFrame } from '../editor/frames';
import type { Shape, Thing } from '../model';
import { isWholeScreen, type Prototype } from '../play/moves';
import { familyOf, type Family } from '../shapes/place';

export type Gathered = {
  /** The ids of the screens, in the order of the drawing. */
  readonly screens: readonly string[];
  /** The one to begin with. */
  readonly first: string;
  readonly family: Family;
};

/** Frames, and what else moves lead to or from. A component beside the screens is none. */
function screensOf(scene: Scene, prototype: Prototype, first: string): string[] {
  const found = new Set([first]);
  // A set that grows while it is gone through goes on with what was added
  found.forEach((id) => {
    prototype.from(id).forEach(({ to, among = [], passage }) => {
      if (passage?.as === 'scroll') return;
      [to, ...among].forEach((one) => {
        found.add(one);
      });
    });
  });
  return scene.order.flatMap((thing) => {
    if (thing.kind !== 'shape') return [];
    const isOwn =
      isFrame(scene.family, thing) &&
      thing.component === undefined &&
      isWholeScreen(scene, thing.id);
    return isOwn || prototype.from(thing.id).length > 0 || found.has(thing.id) ? [thing.id] : [];
  });
}

/** Nothing for a page without a screen. */
export function gathered(scene: Scene, prototype: Prototype): Gathered | undefined {
  const first = prototype.start();
  if (first === undefined) return undefined;
  const screens = screensOf(scene, prototype, first);
  const boxOf = (id: string): Box =>
    scene.placed.get(id)?.box ?? { x: 0, y: 0, width: 0, height: 0 };
  /** The shape as it is drawn, at its place in something else. */
  const put = (id: string, parent: string | undefined): Shape[] => {
    const placed = scene.placed.get(id);
    if (placed === undefined) return [];
    const { shape, ruled, said, box } = placed;
    const seen = { ...(ruled ?? shape), text: said?.text ?? shape.text };
    if (parent !== undefined && parent === shape.parent && shape.placed === undefined)
      return [seen];
    const corner = parent === undefined ? { x: 0, y: 0 } : boxOf(parent);
    const at = { ...box, ...minus(box, corner) };
    // What only stands on it is held where it is, and is none of a stack
    return [{ ...seen, parent, box: at, placed: undefined, anchors: undefined, floats: true }];
  };
  const homes = new Map<string, string>();
  screens.forEach((screen) => {
    prototype.inside(screen).forEach((id) => {
      homes.set(id, screen);
    });
  });
  const things = scene.order.flatMap(({ id, parent }): Thing[] => {
    if (screens.includes(id)) return put(id, undefined);
    const home = homes.get(id);
    if (home === undefined) return [];
    const isKept = parent !== undefined && (parent === home || homes.get(parent) === home);
    return put(id, isKept ? parent : home);
  });
  return { screens, first, family: familyOf(things) };
}
