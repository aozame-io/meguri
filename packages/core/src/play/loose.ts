/** Screens that nobody gets to, and screens that nothing leads on from: often a line that was forgotten. */
import type { ThingId } from '../brands';
import type { Scene } from '../draw/scene';
import { isFrame } from '../editor/frames';
import { screenOf } from '../editor/screens';
import { prototypeOf, startsOn } from './moves';

export type Loose = {
  /** No way leads there from where a reader begins. */
  readonly unreached: readonly ThingId[];
  /** Nothing leads on from there. That is as it should be for the last screen. */
  readonly last: readonly ThingId[];
};
const NONE: Loose = { unreached: [], last: [] };
const known = new WeakMap<Scene, Loose>();

function looked(scene: Scene): Loose {
  // Containers of other diagrams show what is beyond their edge too, and are no screens
  const screens = scene.order.flatMap((thing) =>
    (isFrame(scene.family, thing) && thing.clips === true && thing.component === undefined) ||
    (thing.kind === 'shape' && screenOf(thing) !== undefined)
      ? [thing]
      : [],
  );
  if (screens.length < 2) return NONE;
  const prototype = prototypeOf(scene);
  const waysOn = (id: ThingId): ThingId[] =>
    prototype.from(id).flatMap(({ to, among = [] }) => [[to], among].flat());
  // As long as nothing is joined, there is no way that something could be missing in
  if (screens.every(({ id }) => waysOn(id).length === 0)) return NONE;
  const first = prototype.start();
  const reached = new Set<ThingId>([
    ...startsOn(scene).map(({ id }) => id),
    ...(first === undefined ? [] : [first]),
  ]);
  // oxlint-disable-next-line no-restricted-syntax -- the set grows while it is gone through
  for (const id of reached)
    waysOn(id).forEach((to) => {
      reached.add(to);
    });
  // What lies on another screen is closed with a press beside it
  const closed = new Set(
    screens.flatMap(({ id }) =>
      prototype
        .from(id)
        .filter(({ passage }) => passage?.as === 'over' && passage.keeps !== true)
        .map(({ to }) => to),
    ),
  );
  const goesBack = (id: ThingId): boolean =>
    [id, ...prototype.inside(id)].some(
      (one) => scene.placed.get(one)?.shape.deeds?.some(({ does }) => does === 'back') === true,
    );
  return {
    unreached: screens.flatMap(({ id }) => (reached.has(id) ? [] : [id])),
    last: screens.flatMap(({ id }) =>
      !reached.has(id) || waysOn(id).length > 0 || closed.has(id) || goesBack(id) ? [] : [id],
    ),
  };
}
export function looseOn(scene: Scene): Loose {
  const found = known.get(scene) ?? looked(scene);
  known.set(scene, found);
  return found;
}
