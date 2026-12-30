/** Frames without a fill, such as those of a network in a cloud: they go behind what is there, and around what is chosen. */
import type { ThingId } from '../brands';
import { boxAround, type Box } from '../canvas/geometry';
import type { Page, Shape, Thing } from '../model';
import { placeOf } from '../shapes/place';
import { rehomed } from './containers';
import { topmost } from './copies';
import type { Editor } from './editor';
import { inserted, ordered } from './edits';

const isHollow = (thing: Thing | undefined): boolean =>
  thing?.kind === 'shape' && thing.container && thing.look.fill === undefined;

/** The page with a new frame behind the others: in front of them, it would take every press that is meant for what is in it. */
export function hollowBehind(page: Page, ids: readonly ThingId[]): Page {
  const known = new Map(page.things.map((thing) => [thing.id, thing]));
  return ordered(
    page,
    ids.filter((id) => isHollow(known.get(id))),
    'back',
  );
}

/** Between the edge and what is in it: a title fits above, and the name of an icon below. */
const ROOM = { side: 40, top: 60, bottom: 50 } as const;

/** The chosen shapes when a frame can go around them: they lie in the same thing, and none of them holds others. */
function chosenIn(editor: Editor): Shape[] {
  const { family } = editor.scene();
  const things = topmost(editor.page(), editor.selection()).flatMap(
    (id) => family.byId.get(id) ?? [],
  );
  const shapes = things.filter((thing) => thing.kind === 'shape');
  const isLoose = shapes.every(
    ({ container, locked, placed, parent }) =>
      !container && !locked && placed === undefined && parent === shapes[0]?.parent,
  );
  return isLoose ? shapes : [];
}

/** Puts a new frame, as it was just made, around the chosen shapes, which lie in it from then on. `false` when there are none to go around. */
export function framedChosen(editor: Editor, frame: Shape): boolean {
  const shapes = chosenIn(editor);
  const { family } = editor.scene();
  const all = boxAround(
    shapes.flatMap((shape) => {
      const { x, y, width, height } = placeOf(family, shape).box;
      return [
        { x, y },
        { x: x + width, y: y + height },
      ];
    }),
  );
  const [first] = shapes;
  if (all === undefined || first === undefined) return false;
  const { side, top, bottom } = ROOM;
  const tight = { width: all.width + 2 * side, height: all.height + top + bottom };
  // Around a single one it keeps its usual size: more will come beside it
  const least = shapes.length === 1 ? frame.box : tight;
  const width = Math.max(tight.width, least.width);
  const height = Math.max(tight.height, least.height);
  const box: Box = {
    x: all.x + (all.width - width) / 2,
    y: all.y - top - (height - tight.height) / 2,
    width,
    height,
  };
  const { id } = frame;
  const placed = inserted(editor.page(), [{ ...frame, parent: editor.layer(), box }]);
  const homed = hollowBehind(rehomed(placed, [id], first.parent), [id]);
  const inside = shapes.map((shape) => shape.id);
  editor.edit(() => rehomed(homed, inside, id), { select: [id] });
  return true;
}
