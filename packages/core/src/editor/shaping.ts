/** Moving the points of a form: with the pointer on the drawing, with the keys, and from the panel. */
import { minus, type Point } from '../canvas/geometry';
import { tiedKnots } from '../shapes/branching';
import { isBare } from '../shapes/forms';
import { dividedWay, movedKnot, turnedKnot, withKnot, type Way } from '../shapes/knots';
import { withoutKnots } from '../shapes/parting';
import type { Placed } from '../shapes/place';
import { isTable, spotOf } from '../shapes/tables';
import type { Editor } from './editor';
import { removed } from './edits';
import { outlineOnSheet, wayOnSheet, reshaped } from './ways';

/** The shape whose points are shown, the one of them that was chosen last, and what else is. */
export type Shaping = {
  readonly id: string;
  readonly knot: number | undefined;
  readonly also?: readonly number[] | undefined;
};
export type Shaped = {
  readonly placed: Placed;
  /** On the sheet. */
  readonly way: Way;
  readonly knot: number | undefined;
  /** All that are chosen, with that one. */
  readonly chosen: readonly number[];
};

/** The way with some of its points moved, and with those that lie on them. */
export const withMoved = (way: Way, indexes: readonly number[], by: Point): Way =>
  tiedKnots(way, indexes).reduce((all, index) => {
    const knot = all.knots[index];
    return knot === undefined ? all : withKnot(all, index, movedKnot(knot, by));
  }, way);

/** What is chosen, when it is one shape. */
export const only = (editor: Editor): Placed | undefined => {
  const [id, second] = editor.selection();
  return id === undefined || second !== undefined ? undefined : editor.scene().placed.get(id);
};
/** What is being shaped now: as long as it is the only thing chosen. */
export function shapedIn(editor: Editor): Shaped | undefined {
  const { shaping, fixed } = editor.state();
  const placed = only(editor);
  if (shaping === undefined || fixed || placed?.shape.id !== shaping.id) return undefined;
  const way = wayOnSheet(placed);
  if (way === undefined) return undefined;
  const { knot, also = [] } = shaping;
  const chosen = [...also, ...(knot === undefined ? [] : [knot])].filter(
    (index) => way.knots[index] !== undefined,
  );
  return { placed, way, knot: chosen.at(-1), chosen };
}

/** The chosen shape with an outline that can be made of points. */
export function outlined(editor: Editor): { placed: Placed; way: Way } | undefined {
  const placed = only(editor);
  if (placed === undefined || editor.state().fixed) return undefined;
  const { shape } = placed;
  const { family } = editor.scene();
  const isOwn = shape.way !== undefined || shape.placed !== undefined || shape.container;
  if (isOwn || isBare(shape.shape) || spotOf(family, shape) !== undefined) return undefined;
  if (isTable(shape)) return undefined;
  const way = outlineOnSheet(placed);
  return way && { placed, way };
}

export function shapeCommands(editor: Editor) {
  const chooseAll = (knots: readonly number[]): void => {
    const { shaping } = editor.state();
    if (shaping !== undefined)
      editor.set({ shaping: { id: shaping.id, knot: knots.at(-1), also: knots.slice(0, -1) } });
  };
  /** With `adds` the others stay chosen, and one that is chosen is not any more. */
  const choose = (knot: number | undefined, adds = false): void => {
    const chosen = adds ? (shapedIn(editor)?.chosen ?? []) : [];
    const others = chosen.filter((one) => one !== knot);
    const isNew = knot !== undefined && others.length === chosen.length;
    chooseAll(isNew ? [...others, knot] : others);
  };
  const put = (placed: Placed, way: Way, group?: string): void => {
    editor.edit((page) => reshaped(page, placed, way), group === undefined ? {} : { group });
  };
  const outline = () => outlined(editor);
  return {
    /** Whether the chosen shape goes by points, or has an outline that could. */
    shapedBy(): 'points' | 'outline' | undefined {
      if (only(editor)?.shape.way !== undefined) return 'points';
      return outline() === undefined ? undefined : 'outline';
    },
    /** The points that can be moved now. */
    shaped: (): Shaped | undefined => shapedIn(editor),
    /** Shows the points of the chosen shape. One of another form becomes one that goes by points. */
    shape(): void {
      const placed = only(editor);
      if (placed === undefined || editor.state().fixed) return;
      const found = outline();
      if (found !== undefined) put(found.placed, found.way);
      else if (placed.shape.way === undefined) return;
      editor.set({ shaping: { id: placed.shape.id, knot: undefined }, piecing: undefined });
    },
    endShaping(): void {
      if (editor.state().shaping !== undefined) editor.set({ shaping: undefined });
    },
    chooseKnot: choose,
    chooseKnots: chooseAll,
    /** All that are chosen. */
    moveKnots(by: Point): void {
      const now = shapedIn(editor);
      if (now === undefined || now.chosen.length === 0) return;
      const { placed, way, chosen } = now;
      put(placed, withMoved(way, chosen, by), `${placed.shape.id} points ${chosen.join(' ')}`);
    },
    putKnot(index: number, point: Point): void {
      const now = shapedIn(editor);
      const knot = now?.way.knots[index];
      if (now === undefined || knot === undefined) return;
      const { placed, way } = now;
      const next = withMoved(way, [index], minus(point, knot.at));
      put(placed, next, `${placed.shape.id} point ${String(index)}`);
    },
    /** A corner becomes round, and a round one a corner. */
    turnKnot(index: number): void {
      const now = shapedIn(editor);
      if (now !== undefined) put(now.placed, turnedKnot(now.way, index));
    },
    /** One more point in the middle of the piece after that one. */
    divide(index: number): void {
      const now = shapedIn(editor);
      if (now === undefined) return;
      put(now.placed, dividedWay(now.way, index));
      choose(index + 1);
    },
    /** Those, or all that are chosen. Without its last two points nothing is left of a shape. */
    removeKnots(indexes?: readonly number[]): void {
      const now = shapedIn(editor);
      const gone = indexes ?? now?.chosen ?? [];
      if (now === undefined || gone.length === 0) return;
      const next = withoutKnots(now.way, tiedKnots(now.way, gone));
      if (next === undefined) {
        editor.edit((page) => removed(page, [now.placed.shape.id]), { select: [] });
        return;
      }
      put(now.placed, next);
      choose(undefined);
    },
    closeWay(closed: boolean): void {
      const now = shapedIn(editor);
      if (now !== undefined) put(now.placed, { ...now.way, closed });
    },
  };
}
export type ShapeCommands = ReturnType<typeof shapeCommands>;
