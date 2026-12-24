/** Moving the points of a form: with the pointer on the drawing, with the keys, and from the panel. */
import { add, minus, type Point } from '../canvas/geometry';
import type { Drag, Pressed } from '../canvas/gestures';
import { pointOnGrid } from '../canvas/grid';
import type { Page } from '../model';
import { isBare } from '../shapes/forms';
import {
  dividedWay,
  movedKnot,
  pulled,
  turnedKnot,
  withKnot,
  withoutKnot,
  type Handle,
  type Knot,
  type Way,
} from '../shapes/knots';
import type { Placed } from '../shapes/place';
import { isTable, spotOf } from '../shapes/tables';
import { gridOf, sheetAt, type DragTools } from './drags';
import type { Editor } from './editor';
import { removed } from './edits';
import { outlineOnSheet, wayOnSheet, reshaped } from './ways';

/** The shape whose points are shown, and the one of them that is chosen. */
export type Shaping = { readonly id: string; readonly knot: number | undefined };
export type Shaped = {
  readonly placed: Placed;
  /** On the sheet. */
  readonly way: Way;
  readonly knot: number | undefined;
};

const only = (editor: Editor): Placed | undefined => {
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
  const { knot } = shaping;
  return {
    placed,
    way,
    knot: knot === undefined || way.knots[knot] === undefined ? undefined : knot,
  };
}

export function shapeCommands(editor: Editor) {
  const choose = (knot: number | undefined): void => {
    const { shaping } = editor.state();
    if (shaping !== undefined) editor.set({ shaping: { ...shaping, knot } });
  };
  const put = (placed: Placed, way: Way, group?: string): void => {
    editor.edit((page) => reshaped(page, placed, way), group === undefined ? {} : { group });
  };
  /** An outline that can be made of points. */
  const outline = (): { placed: Placed; way: Way } | undefined => {
    const placed = only(editor);
    if (placed === undefined || editor.state().fixed) return undefined;
    const { shape } = placed;
    const { family } = editor.scene();
    const isOwn = shape.way !== undefined || shape.placed !== undefined || shape.container;
    if (isOwn || isBare(shape.shape) || spotOf(family, shape) !== undefined) return undefined;
    if (isTable(shape)) return undefined;
    const way = outlineOnSheet(placed);
    return way && { placed, way };
  };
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
      editor.set({ shaping: { id: placed.shape.id, knot: undefined } });
    },
    endShaping(): void {
      if (editor.state().shaping !== undefined) editor.set({ shaping: undefined });
    },
    chooseKnot: choose,
    putKnot(index: number, point: Point): void {
      const now = shapedIn(editor);
      const knot = now?.way.knots[index];
      if (now === undefined || knot === undefined) return;
      const { placed, way } = now;
      const next = withKnot(way, index, movedKnot(knot, minus(point, knot.at)));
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
    /** Without its last two points nothing is left of a shape. */
    removeKnot(index: number): void {
      const now = shapedIn(editor);
      if (now === undefined) return;
      const next = withoutKnot(now.way, index);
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
type ShapeCommands = ReturnType<typeof shapeCommands>;

/** What a press on a point, on a handle of one or on the middle of a piece begins. */
export function shapingAt(
  { editor }: DragTools,
  commands: ShapeCommands,
  from: Pressed,
): Drag | undefined {
  const now = shapedIn(editor);
  const grip =
    from.target instanceof Element
      ? from.target.closest<SVGElement>('[data-knot],[data-pull],[data-divide]')
      : null;
  if (now === undefined || grip === null) return undefined;
  const { knot, pull, divide, of } = grip.dataset;
  const index = Number(knot ?? divide ?? of);
  const page = editor.page();
  const start = sheetAt(editor, from);
  const drag = (
    change: (by: Point, at: Pressed) => Way,
    chosen: number,
    click: () => void,
  ): Drag => {
    let last: Page = page;
    return {
      move(at) {
        last = reshaped(page, now.placed, change(minus(sheetAt(editor, at), start), at));
        editor.draft(last);
      },
      end(_, hasMoved) {
        editor.draft(undefined);
        if (hasMoved) editor.edit(() => last);
        else click();
        commands.chooseKnot(chosen);
      },
      cancel() {
        editor.draft(undefined);
      },
    };
  };
  const moving = (way: Way, at: number, click: () => void): Drag | undefined => {
    const held = way.knots[at];
    if (held === undefined) return undefined;
    return drag(
      (by, to) => {
        const spot = pointOnGrid(add(held.at, by), gridOf(page, to));
        return withKnot(way, at, movedKnot(held, minus(spot, held.at)));
      },
      at,
      click,
    );
  };
  if (knot !== undefined)
    return moving(now.way, index, () => {
      if (from.alt) commands.turnKnot(index);
    });
  if (divide !== undefined)
    return moving(dividedWay(now.way, index), index + 1, () => commands.divide(index));
  const held: Knot | undefined = now.way.knots[index];
  const handle: Handle = pull === 'before' ? 'before' : 'after';
  const spot = held?.[handle];
  if (held === undefined || spot === undefined) return undefined;
  return drag(
    (by, at) => {
      const to = pointOnGrid(add(spot, by), gridOf(page, at));
      return withKnot(now.way, index, pulled(held, handle, to, at.alt));
    },
    index,
    () => undefined,
  );
}

const STEPS: Readonly<Record<string, Point>> = {
  ArrowUp: { x: 0, y: -1 },
  ArrowRight: { x: 1, y: 0 },
  ArrowDown: { x: 0, y: 1 },
  ArrowLeft: { x: -1, y: 0 },
};
/** The keys while points are shown: Tab goes through them, the arrow keys move one, and Delete takes it away. */
export function shapingKey(
  editor: Editor,
  commands: ShapeCommands,
  { key, shiftKey, ctrlKey, metaKey, altKey }: KeyboardEvent,
): boolean {
  const now = shapedIn(editor);
  if (now === undefined || ctrlKey || metaKey || altKey) return false;
  const { knot, way } = now;
  const chosen = knot === undefined ? undefined : way.knots[knot];
  if (key === 'Escape' || key === 'Enter') {
    if (chosen !== undefined && key === 'Escape') commands.chooseKnot(undefined);
    else commands.endShaping();
    return true;
  }
  if (key === 'Tab') {
    const next =
      knot === undefined ? (shiftKey ? way.knots.length - 1 : 0) : knot + (shiftKey ? -1 : 1);
    if (way.knots[next] === undefined) {
      commands.endShaping();
      return false;
    }
    commands.chooseKnot(next);
    return true;
  }
  if (knot === undefined || chosen === undefined) return false;
  const step = STEPS[key];
  if (step !== undefined) {
    const { grid, gridSize } = editor.page();
    const by = shiftKey || !grid ? 1 : gridSize;
    commands.putKnot(knot, add(chosen.at, { x: step.x * by, y: step.y * by }));
    return true;
  }
  if (key === 'Delete' || key === 'Backspace') {
    commands.removeKnot(knot);
    return true;
  }
  return false;
}
