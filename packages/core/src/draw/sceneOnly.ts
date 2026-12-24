import type { Scene } from './scene';

/** The scene with those things only, and all that lies in them. They stay as they are on the whole page. */
export function sceneOfOnly(scene: Scene, ids: readonly string[]): Scene {
  const shown = new Set(ids);
  const order = scene.order.filter(({ id, kind, parent }) => {
    // What lies in a thing comes after it
    const isShown = shown.has(id) || (parent !== undefined && shown.has(parent));
    if (isShown) shown.add(id);
    return isShown && kind !== 'layer';
  });
  const isDrawn = ([id]: readonly [string, unknown]): boolean => shown.has(id);
  return {
    page: scene.page,
    family: scene.family,
    markOf: scene.markOf,
    order,
    placed: new Map([...scene.placed].filter(isDrawn)),
    lines: new Map([...scene.lines].filter(isDrawn)),
    marks: order.flatMap(({ id }) => scene.markOf(id) ?? []),
  };
}
