/** Makes things larger or smaller with all that is in them and on them: lines, letters, corners and the room between. */
import type { ThingId } from '../brands';
import { add, middle, type Box, type Point } from '../canvas/geometry';
import type { Scene } from '../draw/scene';
import type { Page, Thing } from '../model';
import { lineBy, lineThrough, shapeBy } from '../shapes/larger';
import { withInner } from '../shapes/place';
import { topmost } from './copies';
import type { Editor } from './editor';
import { patched } from './edits';
import { placedAt } from './sizes';

export type Growing = { readonly from: Box; readonly to: Box };
/** How many times as large it is afterwards. */
const growthOf = ({ from, to }: Growing): number =>
  from.width > 0 ? to.width / from.width : from.height > 0 ? to.height / from.height : 1;

/** The page with the things as much larger as the one box is than the other, and where that has them. */
export function scaledWhole(
  page: Page,
  { family, placed, lines }: Scene,
  ids: readonly ThingId[],
  growing: Growing,
): Page {
  const by = growthOf(growing);
  if (by === 1 || !(by > 0)) return page;
  const { from, to } = growing;
  const tops = new Set(topmost(page, ids));
  /** Where a point of the sheet is then, seen from a corner that stays. */
  const put = (corner: Point) => (point: Point) => ({
    x: to.x + (point.x + corner.x - from.x) * by - corner.x,
    y: to.y + (point.y + corner.y - from.y) * by - corner.y,
  });
  const boxes = new Map<string, Box>();
  tops.forEach((id) => {
    const at = placed.get(id)?.box;
    if (at === undefined) return;
    const corner = put({ x: 0, y: 0 })(at);
    boxes.set(id, { ...corner, width: at.width * by, height: at.height * by });
  });
  const grown = patched(page, withInner(family, tops), (thing): Thing => {
    if (thing.kind === 'layer') return thing;
    const isTop = tops.has(thing.id);
    if (thing.kind === 'line') {
      const corner = lines.get(thing.id)?.origin ?? { x: 0, y: 0 };
      const within = (point: Point): Point => ({ x: point.x * by, y: point.y * by });
      return lineThrough(lineBy(thing, by), isTop ? put(corner) : within);
    }
    const { x, y, width, height } = thing.box;
    const size = { width: width * by, height: height * by };
    if (!isTop) return { ...shapeBy(thing, by), box: { x: x * by, y: y * by, ...size } };
    // It grows around its middle at first, and is put in its place after that
    const corner = add(middle(thing.box), { x: -size.width / 2, y: -size.height / 2 });
    return { ...shapeBy(thing, by), box: { ...corner, ...size } };
  });
  return placedAt(grown, boxes);
}

/** As much larger or smaller as somebody would want at once. */
const MOST_TIMES = 100;
export function scaleCommands(editor: Editor) {
  return {
    /** Whether the handles take along what the things are drawn with. */
    isScaling: (): boolean => editor.state().tool === 'scale',
    /** Switches that on or off. */
    scaleWith(on: boolean): void {
      editor.set({ tool: on ? 'scale' : 'select' });
    },
    /** Makes what is chosen so many times as large. Its upper left corner stays. */
    scaleBy(factor: number): void {
      const from = editor.bounds(editor.selection());
      if (from === undefined || !(factor >= 1 / MOST_TIMES && factor <= MOST_TIMES)) return;
      const to = { ...from, width: from.width * factor, height: from.height * factor };
      editor.edit((page) => scaledWhole(page, editor.scene(), editor.selection(), { from, to }));
    },
  };
}
