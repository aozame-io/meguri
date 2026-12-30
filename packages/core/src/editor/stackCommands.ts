/** Makes stacks out of what is chosen, by one key. */
import { NO_THING, type ThingId } from '../brands';
import { boxAround, grow, type Box } from '../canvas/geometry';
import type { Shape } from '../model';
import { canFitText } from '../shapes/fitting';
import { familyOf, type Family } from '../shapes/place';
import type { Stack } from '../stack';
import { isIn, isScreenLike } from './boards';
import { rehomed } from './containers';
import { topmost } from './copies';
import type { Editor } from './editor';
import { inserted } from './edits';
import { FRAME, freshShape, STACK } from './newShapes';
import { membersOf } from './stackParts';
import { along, slotted, stackFor, wayOf, withWay, type Row } from './stacks';
import { fittedToText } from './textSizes';

const NONE: Stack['padding'] = { top: 0, right: 0, bottom: 0, left: 0 };
const boxesOf = (row: Row): Box | undefined =>
  boxAround(row.flatMap(([, box]) => [box, { x: box.x + box.width, y: box.y + box.height }]));
const size = (length: number): number => Math.max(0, Math.round(length));
/** The room that is between the edge of a frame and what lies in it now. */
function roomNow({ box }: Shape, all: Box): Stack['padding'] {
  const [top, left] = [size(all.y), size(all.x)];
  return {
    top,
    right: size(box.width - all.width - left),
    bottom: size(box.height - all.height - top),
    left,
  };
}

const isHome = (family: Family, id: string | undefined): boolean => {
  const thing = family.byId.get(id ?? '');
  return thing?.kind === 'layer' || (thing?.kind === 'shape' && thing.container);
};
export function stacking(editor: Editor) {
  /** The chosen shapes that can lie in another one than they do. */
  const loose = (): ThingId[] => {
    const { family, placed } = editor.scene();
    return topmost(editor.page(), editor.selection()).filter((id) => {
      const shape = placed.get(id)?.shape;
      return shape !== undefined && shape.placed === undefined && isHome(family, shape.parent);
    });
  };
  return {
    canFitText: (): boolean =>
      editor.chosen().some((one) => one.kind === 'shape' && one.text.length > 0 && canFitText(one)),
    /** Makes the chosen shapes as large as their texts. The lines of the texts stay as they are. */
    fitText(): void {
      editor.edit((page) => fittedToText(page, editor.selection(), editor.measure));
    },
    canStack: (): boolean => loose().length > 0,
    /** Puts a stack around the chosen shapes, where they stand. */
    stack(): void {
      const row: Row = loose().flatMap((id): [ThingId, Box][] => {
        const box = editor.bounds([id]);
        return box === undefined ? [] : [[id, box]];
      });
      const all = boxesOf(row);
      if (all === undefined) return;
      const page = editor.page();
      const family = familyOf(page.things);
      const { byId } = family;
      const only = row.length === 1 ? byId.get(row[0]?.[0] ?? NO_THING) : undefined;
      if (only?.kind === 'shape' && isScreenLike(only) && only.stack === undefined) {
        const inner: Row = membersOf(family, only).map(({ id, box }) => [id, box]);
        const taken = boxesOf(inner);
        if (taken !== undefined) {
          editor.edit(() => withWay(page, [only.id], wayOf(inner), roomNow(only, taken)));
          return;
        }
      }
      const parents = new Set(row.map(([id]) => byId.get(id)?.parent));
      const home = byId.get([...parents][0] ?? NO_THING);
      // In a screen it is not seen itself. Around a single one, such as the text of a button, there is room
      const isPlain = row.every(([id]) => isIn(family, byId.get(id)));
      const way = isPlain && row.length === 1 ? 'row' : wayOf(row);
      const padding = isPlain && row.length > 1 ? NONE : STACK.padding;
      const fresh = freshShape(FRAME, editor.layer(), grow(all, padding.top));
      const look = isPlain ? { ...fresh.look, fill: undefined, stroke: undefined } : fresh.look;
      const frame: Shape = { ...fresh, look, stack: stackFor(row, way, padding) };
      const ids = along(row, way).map(([id]) => id);
      let next = inserted(page, [frame]);
      // Into the same container first, at the place of the first one: what lies in the frame then comes along
      if (parents.size === 1 && home?.kind === 'shape') next = rehomed(next, [frame.id], home.id);
      next = slotted(next, [frame.id], NO_THING, ids[0]);
      next = rehomed(next, ids, frame.id);
      editor.edit(() => next, { select: [frame.id] });
    },
  };
}
