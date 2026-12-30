/** Which thing a pointer means. */
import { NO_THING, ThingId, sure } from '../brands';
import type { Point, ScreenPoint } from '../canvas/geometry';
import { picked, type Selection } from '../canvas/selection';
import { toSheet } from '../canvas/view';
import type { Scene } from '../draw/scene';
import { isForm } from '../form/paper';
import { awayFromWay } from '../lines/bends';
import { around, isHit, isLocked, isOn, type Placed } from '../shapes/place';
import { spotOf } from '../shapes/tables';
import type { Editor } from './editor';
import { isGrip } from './grips';
import { cellsIn, partOf } from './tableEdits';
import { wholePart } from './tableMerge';

/** The id that the drawn element under the pointer belongs to; the name over a screen belongs to that. */
export function thingAt(target: EventTarget | null): ThingId | undefined {
  if (!(target instanceof Element)) return undefined;
  const { thing, name } = target.closest<SVGElement>('[data-thing],[data-name]')?.dataset ?? {};
  const id = thing ?? name;
  return id === undefined ? undefined : sure(ThingId, id);
}

/** So near a line a press is meant for it, in pixels. At its own size the drawn element is as wide. */
const BESIDE = 6;
/** The same, and from afar a line that is as near on the screen: there the drawn ones are too thin to be hit. */
export function thingNear(
  editor: Editor,
  target: EventTarget | null,
  at: ScreenPoint,
): ThingId | undefined {
  const id = thingAt(target);
  const { view } = editor.state();
  if (id !== undefined || view.scale >= 1 || isGrip(target)) return id;
  const { order, lines } = editor.scene();
  const spot = toSheet(view, at);
  const near = order.flatMap((thing) => {
    const points = lines.get(thing.id)?.points ?? [];
    const away = awayFromWay(points, spot) * view.scale;
    return away <= BESIDE ? [{ id: thing.id, away }] : [];
  });
  return near.toSorted((a, b) => a.away - b.away)[0]?.id;
}

/**
 * What a press on a thing chooses. In a group that is the group, until something in the group is chosen:
 * then it is the thing itself, and so it is with the cells of a table. What is locked cannot be chosen, nor the paper
 * that the fields of a form lie on: it would be moved or deleted with all of them by mistake.
 */
export function meant(
  scene: Scene,
  id: ThingId,
  selection: Selection<ThingId>,
): ThingId | undefined {
  const { family } = scene;
  const thing = family.byId.get(id);
  if (thing === undefined || isLocked(family, thing) || isForm(thing)) return undefined;
  // A shape that lies in a cell is a thing of its own, but a cell belongs to its table
  const table = spotOf(family, thing)?.grid.table;
  const groups = around(family, thing).filter(
    (outer) => outer === table || (outer.kind === 'shape' && outer.shape === 'group'),
  );
  let found = id;
  // oxlint-disable-next-line no-restricted-syntax -- stops at the group that the selection is in
  for (const group of groups) {
    const isInside =
      selection.includes(group.id) ||
      selection.some((one) => {
        const chosen = family.byId.get(one);
        return chosen !== undefined && around(family, chosen).includes(group);
      });
    if (isInside) break;
    found = group.id;
  }
  return found;
}

/** What is chosen after a press. With Shift that adds to the others, and in a table all cells in between. */
export function chosenBy(
  scene: Scene,
  before: Selection<ThingId>,
  id: ThingId,
  { adds }: { adds: boolean },
): Selection<ThingId> {
  const isCell = (one: string): boolean =>
    spotOf(scene.family, scene.family.byId.get(one)) !== undefined;
  const part =
    adds && !before.includes(id) && isCell(id) && before.every(isCell)
      ? partOf(scene.page, [...before, id])
      : undefined;
  return part === undefined || before.length === 0
    ? picked(before, id, adds)
    : cellsIn(wholePart(part));
}

/** The front shape at a point of the sheet that a line can end at. */
export function shapeAt(scene: Scene, point: Point, without?: string): Placed | undefined {
  // oxlint-disable-next-line no-restricted-syntax -- stops at the topmost shape under the pointer, at each move of it
  for (const { id } of scene.order.toReversed()) {
    const placed = scene.placed.get(id);
    if (placed === undefined || id === without || placed.shape.shape === 'group') continue;
    // A text on a line belongs to the line
    const spot = spotOf(scene.family, placed.shape);
    if (spot?.column !== undefined && isOn(placed, point))
      // A line ends at the row: that has its places on both sides of the table
      return scene.placed.get(spot.grid.rows[spot.row]?.id ?? NO_THING);
    const isLabel = around(scene.family, placed.shape).some((outer) => outer.kind === 'line');
    if (!isLabel && isHit(placed, point)) return placed;
  }
  return undefined;
}
