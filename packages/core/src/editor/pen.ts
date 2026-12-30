/**
 * The pen: a press puts a point, a pull from there bends the way through it. A press on the first point closes the form,
 * and one on the last point, Enter, Escape or another tool ends it as it is.
 */
import { soundBorder } from '../border';
import { NO_THING } from '../brands';
import { add, bearing, distance, minus, samePoint, type Point } from '../canvas/geometry';
import type { Drag, Pressed } from '../canvas/gestures';
import { onGrid, pointOnGrid } from '../canvas/grid';
import { newId } from '../id';
import type { Page, Shape } from '../model';
import { knotNear, withStroke } from '../shapes/branching';
import { smoothKnot, type Knot, type Way } from '../shapes/knots';
import type { Placed } from '../shapes/place';
import { containerAt, rehomed } from './containers';
import { gridOf, sheetAt, type DragTools } from './drags';
import { inserted, patched } from './edits';
import { shapedIn } from './shaping';
import { likeStandard } from './standard';
import { drawnShape, reshaped, unfilled } from './ways';

/** So near to a point it is meant, in pixels. */
const reachOf = (touch: boolean): number => (touch ? 16 : 8);

type Formed = { readonly placed: Placed; readonly way: Way };
/** The shape with one more line in it. Where lines meet, the end of one is as round as a corner. */
function branched(page: Page, { placed, way }: Formed, { knots, closed }: Way): Page {
  const next = reshaped(page, placed, withStroke(way, knots, closed));
  return patched(next, [placed.shape.id], (thing) => {
    if (thing.kind !== 'shape') return thing;
    const { border } = thing.look;
    return { ...thing, look: { ...thing.look, border: soundBorder({ cap: 'round', ...border }) } };
  });
}

export type Pen = {
  press: (at: Pressed) => Drag;
  hover: (at: Pressed) => void;
  /** Does what a key says while something is drawn. */
  key: (event: KeyboardEvent) => boolean;
  /** Ends what is drawn when another tool was taken, or the page changed. */
  settle: () => void;
};

export function createPen({ editor, guide }: DragTools): Pen {
  let knots: readonly Knot[] = [];
  let id = NO_THING;
  let page: Page | undefined;
  /** The shape whose points are shown, which gets what is drawn. */
  let base: Formed | undefined;

  const shapeOf = (way: Way): Shape => {
    const shape = drawnShape(way, editor.layer());
    const like = way.closed
      ? likeStandard(editor, shape)
      : unfilled(likeStandard(editor, unfilled(shape)));
    return { ...like, id };
  };
  const show = (next?: Knot, closed = false): void => {
    const all = next === undefined ? knots : [...knots, next];
    guide({ pen: { knots: all, closed } });
    if (base !== undefined) {
      editor.draft(
        all.length < 2 ? undefined : branched(editor.page(), base, { knots: all, closed }),
      );
      return;
    }
    editor.draft(
      all.length < 2 ? undefined : inserted(editor.page(), [shapeOf({ knots: all, closed })]),
    );
  };
  const end = (closed = false): void => {
    const drawn = knots;
    const shape = drawn.length > 1 ? shapeOf({ knots: drawn, closed }) : undefined;
    const isHere = page?.id === editor.page().id;
    const onto = base;
    base = undefined;
    knots = [];
    id = NO_THING;
    page = undefined;
    guide({});
    editor.draft(undefined);
    if (onto !== undefined && shape !== undefined && isHere)
      editor.edit((now) => branched(now, onto, { knots: drawn, closed }));
    else if (shape !== undefined && isHere) {
      const [first] = drawn;
      const home = first && containerAt(editor.scene(), first.at)?.shape.id;
      editor.edit((now) => rehomed(inserted(now, [shape]), [shape.id], home), {
        select: [shape.id],
      });
    }
    if (editor.state().tool === 'pen') editor.set({ tool: 'select' });
  };
  const back = (): void => {
    knots = knots.slice(0, -1);
    show();
  };
  const isNear = (knot: Knot | undefined, at: Pressed): boolean =>
    knot !== undefined &&
    distance(knot.at, sheetAt(editor, at)) * editor.state().view.scale <= reachOf(at.touch);
  /** On the grid, and with Shift in one of eight directions from there. */
  const placeOf = (at: Pressed, from: Point | undefined): Point => {
    const point = sheetAt(editor, at);
    if (!at.shift || from === undefined) return pointOnGrid(point, gridOf(editor.page(), at));
    const long = distance(from, point);
    if (long === 0) return from;
    const now = bearing(from, point);
    const turn = ((onGrid(now, 45) - now) * Math.PI) / 180;
    const { x, y } = minus(point, from);
    return add(from, {
      x: x * Math.cos(turn) - y * Math.sin(turn),
      y: x * Math.sin(turn) + y * Math.cos(turn),
    });
  };
  /** Closes the form; a pull bends it at the first point. */
  const closing = (first: Knot, own: string): Drag => ({
    move(at) {
      if (id !== own) return;
      const pulled = smoothKnot(first.at, placeOf(at, first.at));
      knots = [{ ...first, before: pulled.before }, ...knots.slice(1)];
      show(undefined, true);
    },
    end() {
      if (id === own) end(true);
    },
    cancel() {
      if (id !== own) return;
      knots = [first, ...knots.slice(1)];
      show();
    },
  });
  const putting = (point: Point): Drag => {
    let knot: Knot = { at: point };
    // A key can end the form while the point is still pulled
    const own = id;
    show(knot);
    return {
      move(at) {
        if (id !== own) return;
        knot = smoothKnot(point, placeOf(at, point));
        show(knot);
      },
      end() {
        if (id !== own) return;
        knots = [...knots, knot];
        show();
      },
      cancel() {
        if (id === own) show();
      },
    };
  };
  const ending: Drag = {
    move() {
      // Only the press counts
    },
    end: () => end(),
    cancel() {
      // Nothing was done yet
    },
  };
  /** A point of the shape that gets what is drawn. */
  const spotOn = (at: Pressed): Point | undefined =>
    base && knotNear(base.way, sheetAt(editor, at), reachOf(at.touch) / editor.state().view.scale);
  /** Ends at a point that is there already. */
  const joining = (spot: Point): Drag => ({
    move() {
      // The point stays where it is
    },
    end() {
      knots = [...knots, { at: spot }];
      end();
    },
    cancel() {
      show();
    },
  });
  return {
    press(at) {
      const [first, last] = [knots[0], knots.at(-1)];
      if (first !== undefined && knots.length > 1 && isNear(first, at)) return closing(first, id);
      if (isNear(last, at)) return ending;
      if (first === undefined) {
        id = newId();
        page = editor.page();
        base = shapedIn(editor);
      }
      const spot = spotOn(at);
      if (spot !== undefined && last !== undefined) return joining(spot);
      return putting(spot ?? placeOf(at, last?.at));
    },
    hover(at) {
      const [first, last] = [knots[0], knots.at(-1)];
      if (last === undefined) return;
      if (first !== undefined && knots.length > 1 && isNear(first, at)) {
        show(undefined, true);
        return;
      }
      const to = spotOn(at) ?? placeOf(at, last.at);
      show(samePoint(to, last.at) ? undefined : { at: to });
    },
    key({ key, ctrlKey, metaKey }) {
      if (knots.length === 0) return false;
      const isUndo = (ctrlKey || metaKey) && key.toLowerCase() === 'z';
      if (isUndo || key === 'Backspace' || key === 'Delete') back();
      else if (key === 'Enter' || key === 'Escape') end();
      else return false;
      return true;
    },
    settle() {
      if (page === undefined) return;
      if (editor.state().tool !== 'pen' || page.id !== editor.page().id) end();
    },
  };
}
