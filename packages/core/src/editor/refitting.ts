/** A group is as large as what lies in it. */
import { add, boxAround, minus } from '../canvas/geometry';
import type { Page, Thing } from '../model';
import { familyOf } from '../shapes/place';
import { pointsOf, shifted, ZERO } from '../shapes/shift';

/** The group just around what lies in it. One that is turned stays as it is. */
export function refitted(page: Page, id: string): Page {
  const family = familyOf(page.things);
  const group = family.byId.get(id);
  const inside = (family.within.get(id) ?? []).filter(
    (thing) => thing.kind !== 'shape' || thing.placed === undefined,
  );
  const box = boxAround(inside.flatMap(pointsOf));
  if (group?.kind !== 'shape' || group.rotation !== 0 || box === undefined) return page;
  const by = minus(ZERO, box);
  const isInside = new Set(inside);
  const things = page.things.map((thing): Thing => {
    if (thing === group) return { ...group, box: { ...box, ...add(group.box, box) } };
    return isInside.has(thing) ? shifted(thing, by) : thing;
  });
  return { ...page, things };
}
