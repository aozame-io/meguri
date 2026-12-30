/** Filling the place that is pressed, up to the lines around it. */
import type { Color } from '../brands';
import type { Drag, Pressed } from '../canvas/gestures';
import { linePath } from '../draw/hops';
import type { Page, Shape, Thing } from '../model';
import { piecesIn } from '../shapes/combine';
import { roomOf, waysOfPath } from '../shapes/dividing';
import { faceAt, type Edging, type Face } from '../shapes/faces';
import { isInside, outlineOf } from '../shapes/inside';
import { pathOfWay } from '../shapes/knots';
import { isLocked, type Placed } from '../shapes/place';
import { withTwin } from './carving';
import { filledOutline } from './combining';
import { sheetAt, type DragTools } from './drags';
import type { Editor } from './editor';
import { inserted, ordered, patched } from './edits';
import { drawnShape, wayOnSheet } from './ways';

type Edge = Edging & { readonly thing: Thing; readonly placed: Placed | undefined };
/** All that a place can end at, from the front to the back. What holds other things is only the ground for them. */
function edgesIn(editor: Editor): Edge[] {
  const { order, placed, lines, family } = editor.scene();
  return order.toReversed().flatMap((thing): Edge[] => {
    if (thing.kind === 'line') {
      const laid = lines.get(thing.id);
      if (laid === undefined) return [];
      const path = linePath(laid.points, laid.ruled ?? thing);
      return [{ thing, placed: undefined, path, closed: false }];
    }
    const at = placed.get(thing.id);
    if (at === undefined || thing.kind !== 'shape' || thing.container) return [];
    if ((family.within.get(thing.id)?.length ?? 0) > 0) return [];
    const way = wayOnSheet(at);
    const path = way === undefined ? filledOutline(at) : pathOfWay(way);
    return path === undefined ? [] : [{ thing, placed: at, path, closed: way?.closed ?? true }];
  });
}

const colored = (look: Shape['look'], fill: Color): Shape['look'] => ({
  ...look,
  fill,
  gradient: undefined,
  paints: undefined,
});
const hasFill = ({ placed }: Edge): boolean => {
  const look = placed?.shape.look;
  if (look === undefined) return false;
  return look.fill !== undefined || look.gradient !== undefined || (look.paints ?? []).length > 0;
};

type Found = {
  readonly edges: readonly Edge[];
  readonly face: Face;
  /** The closed forms that the place lies in. */
  readonly under: readonly Edge[];
};
/** With a shape in the place: right above what would cover it, or else behind the lines around it. */
function filled(page: Page, editor: Editor, { edges, face, under }: Found): Page {
  const { way } = face;
  const fresh = drawnShape(way, editor.layer());
  const look = { ...colored(fresh.look, editor.state().sketching.paint), stroke: undefined };
  const cover = under.find(hasFill)?.placed;
  const beside =
    cover ?? edges.findLast(({ placed }, i) => face.of.has(i) && placed !== undefined)?.placed;
  if (beside !== undefined)
    return withTwin(page, beside, { way, look, isBehind: cover === undefined }).page;
  return ordered(inserted(page, [{ ...fresh, look }]), [fresh.id], 'back');
}

export function fillAt({ editor }: DragTools, from: Pressed): Drag {
  const point = sheetAt(editor, from);
  const fill = (): void => {
    const edges = edgesIn(editor);
    const face = faceAt(edges, point);
    if (face === undefined) return;
    const { paint } = editor.state().sketching;
    const under = edges.filter(
      ({ path, closed }) => closed && isInside(outlineOf(piecesIn(path)), point),
    );
    // A whole form gets the color itself, and so does what was filled before
    const whole = under.find(({ path }) => {
      const way = waysOfPath(path);
      return way !== undefined && Math.abs(roomOf(way) - face.size) < face.size / 1000;
    });
    if (whole !== undefined) {
      const { thing } = whole;
      if (isLocked(editor.scene().family, thing)) return;
      editor.edit((page) =>
        patched(page, [thing.id], (one) =>
          one.kind === 'shape' ? { ...one, look: colored(one.look, paint) } : one,
        ),
      );
      return;
    }
    editor.edit((page) => filled(page, editor, { edges, face, under }));
  };
  return {
    move() {
      // The place is the one where the press began
    },
    end: fill,
    cancel() {
      // Nothing was shown
    },
  };
}
