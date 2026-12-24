/** Whether a page is one to try: with real screens, with components that do something, with a frame that scrolls, or with a line between frames. */
import { screenOf } from '../editor/screens';
import type { Page, Thing } from '../model';
import { isLane } from '../shapes/lanes';
import { around, familyOf } from '../shapes/place';
import { scrollingOn } from './scrolling';
import { hasTurns } from './turning';

export function isPlayable(diagram: Parameters<typeof hasTurns>[0], page: Page): boolean {
  if (page.things.some((thing) => thing.kind === 'shape' && screenOf(thing) !== undefined))
    return true;
  if (scrollingOn(page).length > 0) return true;
  const family = familyOf(page.things);
  /** The outermost frame that a thing is or lies in. */
  const frameOf = (id: string | undefined): Thing | undefined => {
    const thing = family.byId.get(id ?? '');
    return thing === undefined
      ? undefined
      : [thing, ...around(family, thing)].findLast(
          (one) => one.kind === 'shape' && one.container && !isLane(one) && one.shape !== 'group',
        );
  };
  const leadsOn = page.things.some((thing) => {
    if (thing.kind !== 'line') return false;
    const [from, to] = [frameOf(thing.from.thing), frameOf(thing.to.thing)];
    return from !== undefined && to !== undefined && from !== to;
  });
  return leadsOn || hasTurns(diagram, page);
}
