/**
 * The places on a screen that scroll. The browser does the scrolling, so that a wheel, a finger and the keys do what they
 * do everywhere; what is drawn below follows.
 */
import type { ThingId } from '../brands';
import { minus, type Box, type Point } from '../canvas/geometry';
import { cutBox } from '../draw/cutting';
import { boundsOf, type Scene } from '../draw/scene';
import { around, withInner } from '../shapes/place';
import { nameOf } from './moves';
import { NOWHERE, contentOf, staysIn } from './scrolling';
import { px } from './sizes';

type Area = { readonly place: HTMLElement; readonly room: HTMLElement };
/** Where something stands: in an area that scrolls or on the screen, from the corner of that. */
export type Spot = { readonly on: HTMLElement; readonly box: Box };

export function createAreas(frame: HTMLElement, screen: ThingId, onScroll: () => void) {
  const page = frame.ownerDocument;
  const areas = new Map<ThingId, Area>();
  const made = (id: ThingId): Area => {
    const [place, room] = [page.createElement('div'), page.createElement('div')];
    place.className = 'meguri-play-scroll';
    // The keys scroll it when it has the focus
    place.tabIndex = 0;
    place.setAttribute('role', 'group');
    place.addEventListener('scroll', onScroll);
    place.append(room);
    const area = { place, room };
    areas.set(id, area);
    return area;
  };
  /** The nearest frame around a shape that it scrolls with. */
  const homeOf = ({ family }: Scene, id: string): ThingId | undefined => {
    const thing = family.byId.get(id);
    return (
      thing &&
      around(family, thing).find((outer) => areas.has(outer.id) && !staysIn(family, id, outer.id))
        ?.id
    );
  };
  /** What there is of a shape to press; nothing for what no scrolling brings into sight. */
  const spotOf = (scene: Scene, id: ThingId): Spot | undefined => {
    const home = homeOf(scene, id);
    const inside = withInner(scene.family, [home ?? screen]);
    if (home !== undefined) inside.delete(home);
    const box = cutBox(scene, id, boundsOf(scene, id), { counts: (outer) => inside.has(outer) });
    const corner = boundsOf(scene, home ?? screen);
    const on = home === undefined ? frame : areas.get(home)?.place;
    if (box === undefined || corner === undefined || on === undefined) return undefined;
    return { on, box: { ...box, ...minus(box, corner) } };
  };
  return {
    spotOf,
    scrolledBy(id: ThingId): Point {
      const place = areas.get(id)?.place;
      return place === undefined ? NOWHERE : { x: place.scrollLeft, y: place.scrollTop };
    },
    /** Scrolls all that is around a shape until it is seen, from the outside in. */
    reveal(scene: Scene, id: ThingId, isCalm: boolean): void {
      const thing = scene.family.byId.get(id);
      const box = boundsOf(scene, id);
      if (thing === undefined || box === undefined) return;
      around(scene.family, thing).forEach((outer) => {
        const place = areas.get(outer.id)?.place;
        const corner = boundsOf(scene, outer.id);
        if (place === undefined || corner === undefined || staysIn(scene.family, id, outer.id))
          return;
        const { x, y } = minus(box, corner);
        place.scrollTo({ left: x, top: y, behavior: isCalm ? 'instant' : 'smooth' });
      });
    },
    /** Makes an area for each of the shapes that has more in it than is seen, and gives them back. */
    lay(scene: Scene, ids: readonly ThingId[]): (Spot & { readonly place: HTMLElement })[] {
      const contents = new Map(ids.map((id) => [id, contentOf(scene, id)] as const));
      areas.forEach(({ place }, id) => {
        if (contents.get(id) !== undefined) return;
        place.remove();
        areas.delete(id);
      });
      contents.forEach((content, id) => {
        if (content !== undefined && !areas.has(id)) made(id);
      });
      return [...areas].flatMap(([id, { place, room }]) => {
        const content = contents.get(id);
        const spot = spotOf(scene, id);
        if (content === undefined || spot === undefined) return [];
        place.setAttribute('aria-label', nameOf(scene, id));
        Object.assign(room.style, { width: px(content.width), height: px(content.height) });
        // One that is put elsewhere begins at its start again
        if (place.parentElement !== spot.on) spot.on.append(place);
        return [{ ...spot, place }];
      });
    },
  };
}
