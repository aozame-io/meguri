import { cutting } from './cutting';
import type { Scene } from './scene';
import { tiledIn } from './seeing';

/**
 * The scene with those things only, and all that lies in them. They stay as they are on the whole page, but a frame that
 * is left out cuts nothing off.
 */
export function sceneOfOnly(scene: Scene, ids: readonly string[]): Scene {
  const shown = new Set(ids);
  const order = scene.order.filter(({ id, kind, parent }) => {
    // What lies in a thing comes after it
    const isShown = shown.has(id) || (parent !== undefined && shown.has(parent));
    if (isShown) shown.add(id);
    return isShown && kind !== 'layer';
  });
  const isDrawn = ([id]: readonly [string, unknown]): boolean => shown.has(id);
  const { page, family } = scene;
  // What a pattern is made of may be left out
  const wholeOf = tiledIn(scene);
  const placed = new Map([...scene.placed].filter(isDrawn));
  const markOf = cutting({ family, placed }, wholeOf);
  return {
    page,
    family,
    wholeOf,
    markOf,
    order,
    placed,
    lines: new Map([...scene.lines].filter(isDrawn)),
    marks: order.flatMap(({ id }) => markOf(id) ?? []),
  };
}
