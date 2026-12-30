/** Frames that stand on the sheet by themselves, such as the screens of an app: they have names, and stand side by side. */
import { holdsBox, overlaps, type Box, type Point } from '../canvas/geometry';
import type { Scene } from '../draw/scene';
import type { Page, Shape, Thing } from '../model';
import type { Family } from '../shapes/place';
import { patched } from './edits';

/** Between two screens there is room for the lines that lead from one to the other. */
const APART = 80;

/** Whether something stands there as on the sheet: in a layer, or in a section that stands so itself. */
export const isGround = (family: Family, id: string | undefined): boolean => {
  const thing = family.byId.get(id ?? '');
  return thing?.kind !== 'shape' || (thing.section === true && isGround(family, thing.parent));
};

/** A container without a title of its own, in nothing but layers and sections. */
export const isFrame = (family: Family, thing: Thing | undefined): thing is Shape =>
  thing?.kind === 'shape' &&
  thing.container &&
  thing.shape === 'rectangle' &&
  thing.section !== true &&
  isGround(family, thing.parent);

/** All of them, or those that stand in a section. */
export const framesIn = ({ order, family, placed }: Scene, section?: string): Box[] =>
  order.flatMap((thing) => {
    const isMeant = section === undefined || thing.parent === section;
    const box = isMeant && isFrame(family, thing) ? placed.get(thing.id)?.box : undefined;
    return box === undefined ? [] : [box];
  });

const pastGrid = (value: number, size: number): number =>
  size > 0 ? Math.ceil(value / size) * size : value;

/** How far something goes to stand on the right of a box, past all that stands there already. */
export function asideOf(scene: Scene, beside: Box, box: Box, grid: number): Point {
  const { family, placed } = scene;
  const others = scene.order.flatMap((thing) => {
    const isOwn = thing.kind === 'shape' && isGround(family, thing.parent);
    const own = isOwn ? placed.get(thing.id)?.box : undefined;
    // The section that it stands in is no neighbor
    return own === undefined ||
      (thing.kind === 'shape' && thing.section === true && holdsBox(own, beside))
      ? []
      : [own];
  });
  const { y } = beside;
  let x = pastGrid(beside.x + beside.width + APART, grid);
  // Each step goes past one of them, so that it ends
  // oxlint-disable-next-line no-restricted-syntax -- goes past one shape after the other until there is room
  for (;;) {
    const at = { ...box, x, y };
    const before = others.find((other) => overlaps(other, at));
    if (before === undefined) return { x: x - box.x, y: y - box.y };
    x = pastGrid(before.x + before.width + APART, grid);
  }
}

/** The name with the first number after it that nothing else has: “Phone”, “Phone 2”, “Phone 3”. In “1440 × 1024” the number is part of the name. */
function free(name: string, taken: ReadonlySet<string>): string {
  if (!taken.has(name)) return name;
  const stem = name.replace(/(?<=[\p{L}\p{M}])\s+\d+$/u, '');
  let number = 2;
  // oxlint-disable-next-line no-restricted-syntax -- counts up to the first free name
  while (taken.has(`${stem} ${String(number)}`)) number += 1;
  return `${stem} ${String(number)}`;
}

/** The page, where these new things have names that nothing else has. Without a name they stay so. */
export function namedApart(page: Page, ids: readonly string[]): Page {
  const fresh = new Set(ids);
  const taken = new Set(page.things.flatMap(({ id, name }) => (fresh.has(id) ? [] : (name ?? []))));
  return patched(page, ids, (thing) => {
    if (thing.name === undefined) return thing;
    const name = free(thing.name, taken);
    taken.add(name);
    return { ...thing, name };
  });
}
