/** Whether a page is one to try: with real screens, with shapes and components that do something, with a frame that is a screen or scrolls, or with a line between frames. */
import { isFrame } from '../editor/frames';
import { screenOf } from '../editor/screens';
import type { Page, Thing } from '../model';
import { isLane } from '../shapes/lanes';
import { around, familyOf } from '../shapes/place';
import { scrollingOn } from './scrolling';
import { hasTurns } from './turning';

/** Screens of an app show nothing beyond their edge. */
const isCut = (thing: Thing): boolean => thing.kind === 'shape' && thing.clips === true;

/** Something that can be a screen. Most drawings have none, and need no further look. */
const isOuter = (thing: Thing): boolean =>
  thing.kind === 'shape' &&
  thing.container &&
  !isLane(thing) &&
  thing.section !== true &&
  thing.shape !== 'group';

export function isPlayable(diagram: Parameters<typeof hasTurns>[0], page: Page): boolean {
  if (page.things.some((thing) => thing.kind === 'shape' && screenOf(thing) !== undefined))
    return true;
  if (scrollingOn(page).length > 0) return true;
  if (page.things.some((thing) => thing.kind === 'shape' && thing.deeds !== undefined)) return true;
  const family = familyOf(page.things);
  if (!page.things.some(isOuter)) return hasTurns(diagram, page);
  if (page.things.some((thing) => isFrame(family, thing) && isCut(thing))) return true;
  /** The outermost frame that a thing is or lies in. */
  const frameOf = (id: string | undefined): Thing | undefined => {
    const thing = family.byId.get(id ?? '');
    return thing === undefined ? undefined : [thing, ...around(family, thing)].findLast(isOuter);
  };
  const leadsOn = page.things.some((thing) => {
    if (thing.kind !== 'line') return false;
    const [from, to] = [frameOf(thing.from.thing), frameOf(thing.to.thing)];
    return from !== undefined && to !== undefined && from !== to;
  });
  return leadsOn || hasTurns(diagram, page);
}
