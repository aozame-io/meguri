/** Which thing the keyboard and the pointer come to from the chosen one: the next on a side, or the one under it. */
import type { ThingId } from '../brands';
import { awayFrom, boxAround, middle, type Point } from '../canvas/geometry';
import { boundsOf, type Scene } from '../draw/scene';
import { around, isHit, isOnLine } from '../shapes/place';
import type { Editor } from './editor';
import type { Side } from './edits';
import { meant } from './picking';
import { WAYS } from './sideWays';

/** Something straight ahead comes before what is as far away but more to the side. */
const ASIDE = 2;

/** The nearest shape on one side of what is chosen: of the shapes that a press would choose now. */
export function nearestTo(
  scene: Scene,
  selection: readonly ThingId[],
  side: Side,
): ThingId | undefined {
  const { family } = scene;
  const way = WAYS[side];
  const from = boxAround(
    selection.flatMap((id) => {
      const box = boundsOf(scene, id);
      return box === undefined ? [] : [box, { x: box.x + box.width, y: box.y + box.height }];
    }),
  );
  if (from === undefined) return undefined;
  const start = middle(from);
  // What holds the chosen one is around it, and not on a side
  const holding = new Set(
    selection.flatMap((id) => {
      const thing = family.byId.get(id);
      return thing === undefined ? [] : around(family, thing).map((outer) => outer.id);
    }),
  );
  const found = new Set(
    scene.order.flatMap((thing) =>
      thing.kind === 'shape' && !isOnLine(family, thing)
        ? (meant(scene, thing.id, selection) ?? [])
        : [],
    ),
  );
  const near = [...found].flatMap((id) => {
    const thing = family.byId.get(id);
    const box = boundsOf(scene, id);
    if (thing === undefined || box === undefined) return [];
    if (selection.includes(id) || holding.has(id)) return [];
    if (around(family, thing).some((outer) => selection.includes(outer.id))) return [];
    const to = middle(box);
    const by = { x: to.x - start.x, y: to.y - start.y };
    const ahead = by.x * way.x + by.y * way.y;
    const aside = Math.abs(by.x * way.y) + Math.abs(by.y * way.x);
    return ahead > 0 && aside <= ASIDE * ahead ? [{ id, far: ahead + ASIDE * aside }] : [];
  });
  return near.toSorted((a, b) => a.far - b.far)[0]?.id;
}

/** All that lies at a point of the sheet, from the front to the back. `reach` is how near a line has to be. */
function thingsAt(
  scene: Scene,
  point: Point,
  selection: readonly ThingId[],
  reach: number,
): ThingId[] {
  const hit = scene.order.toReversed().flatMap(({ id }) => {
    const placed = scene.placed.get(id);
    const points = scene.lines.get(id)?.points ?? [];
    const isThere =
      placed === undefined
        ? points.some((to, i) => i > 0 && awayFrom(point, points[i - 1] ?? to, to) <= reach)
        : placed.shape.shape !== 'group' && isHit(placed, point);
    return isThere ? (meant(scene, id, selection) ?? []) : [];
  });
  return [...new Set(hit)];
}

/** What lies under the chosen thing at a point, and after the last one the front one again. */
export function beneath(
  scene: Scene,
  point: Point,
  selection: readonly ThingId[],
  reach: number,
): ThingId | undefined {
  const there = thingsAt(scene, point, selection, reach);
  const at = there.findIndex((id) => selection.includes(id));
  return there[(at + 1) % there.length];
}

export const nearbyCommands = (editor: Editor, show: () => void) => ({
  /** Chooses the nearest shape on that side. */
  reach(side: Side): void {
    const next = nearestTo(editor.scene(), editor.selection(), side);
    if (next === undefined) return;
    editor.select([next]);
    show();
  },
});
