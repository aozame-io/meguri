/** The points of a form under the pointer and with the keys. */
import { add, boxFrom, holds, minus, type Point } from '../canvas/geometry';
import type { Drag, Pressed } from '../canvas/gestures';
import { pointOnGrid } from '../canvas/grid';
import type { Page } from '../model';
import { dividedWay, pulled, withKnot, type Handle, type Knot, type Way } from '../shapes/knots';
import { gridOf, sheetAt, type DragTools } from './drags';
import type { Editor } from './editor';
import { shapedIn, withMoved, type ShapeCommands } from './shaping';
import { reshaped } from './ways';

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
    keeps = false,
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
        if (!keeps || !hasMoved)
          commands.chooseKnot(chosen, knot !== undefined && from.shift && !hasMoved);
      },
      cancel() {
        editor.draft(undefined);
      },
    };
  };
  const moving = (way: Way, at: number, click: () => void): Drag | undefined => {
    const held = way.knots[at];
    if (held === undefined) return undefined;
    // One of several that are chosen takes the others along
    const isAmong = now.chosen.length > 1 && way === now.way && now.chosen.includes(at);
    return drag(
      (by, to) => {
        const spot = pointOnGrid(add(held.at, by), gridOf(page, to));
        return withMoved(way, isAmong ? now.chosen : [at], minus(spot, held.at));
      },
      at,
      click,
      isAmong && !from.shift,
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

export const STEPS: Readonly<Record<string, Point>> = {
  ArrowUp: { x: 0, y: -1 },
  ArrowRight: { x: 1, y: 0 },
  ArrowDown: { x: 0, y: 1 },
  ArrowLeft: { x: -1, y: 0 },
};
/** Pulls a frame around points, which chooses them. With Shift those that are chosen stay so. */
export function framingKnots(
  { editor, guide }: DragTools,
  commands: ShapeCommands,
  from: Pressed,
): Drag | undefined {
  const now = shapedIn(editor);
  if (now === undefined) return undefined;
  const start = sheetAt(editor, from);
  const before = from.shift ? now.chosen : [];
  return {
    move(at) {
      const marquee = boxFrom(start, sheetAt(editor, at));
      const found = now.way.knots.flatMap((knot, i) => (holds(marquee, knot.at) ? [i] : []));
      commands.chooseKnots([...new Set([...before, ...found])]);
      guide({ marquee });
    },
    end(_, hasMoved) {
      guide({});
      if (hasMoved || from.shift) return;
      commands.endShaping();
      editor.select([]);
    },
    cancel() {
      guide({});
      commands.chooseKnots(now.chosen);
    },
  };
}

/** The keys while points are shown: Tab goes through them, the arrow keys move one, and Delete takes it away. */
export function shapingKey(
  editor: Editor,
  commands: ShapeCommands,
  { key, shiftKey, ctrlKey, metaKey, altKey }: KeyboardEvent,
): boolean {
  const now = shapedIn(editor);
  if (now === undefined || altKey) return false;
  const { knot, way } = now;
  if (ctrlKey || metaKey) {
    if (key.toLowerCase() !== 'a' || shiftKey) return false;
    commands.chooseKnots(way.knots.map((_, i) => i));
    return true;
  }
  if (key === 'q' || key === 'p') {
    editor.set({ tool: key === 'q' ? 'lasso' : 'pen' });
    return true;
  }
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
    commands.moveKnots({ x: step.x * by, y: step.y * by });
    return true;
  }
  if (key === 'Delete' || key === 'Backspace') {
    commands.removeKnots();
    return true;
  }
  return false;
}
