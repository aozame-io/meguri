/** A form that was made of several: another way to make it, moving one of them, and all of them on their own again. */
import type { ThingId } from '../brands';
import { add, minus, type Point } from '../canvas/geometry';
import type { Drag, Pressed } from '../canvas/gestures';
import { pointOnGrid } from '../canvas/grid';
import { mark, type Mark } from '../canvas/marks';
import { toScreen, type View } from '../canvas/view';
import type { Page } from '../model';
import { madeOf } from '../shapes/dividing';
import { boundsOfWay, pathOfWay, wayAt, type Combine, type Made, type Way } from '../shapes/knots';
import { mapped, pathText } from '../shapes/path';
import { isLocked, type Placed } from '../shapes/place';
import { withTwin } from './carving';
import { gridOf, sheetAt, type DragTools } from './drags';
import type { Editor } from './editor';
import { only } from './shaping';
import { STEPS } from './shapingHands';
import { reshaped, wayOnSheet } from './ways';

/** The shape whose forms are shown, and the one of them that is chosen. */
export type Piecing = { readonly id: string; readonly piece: number | undefined };
export type Pieced = {
  readonly placed: Placed;
  /** On the sheet, from the back to the front. */
  readonly made: Made;
  readonly piece: number | undefined;
};

/** The chosen shape with what it was made of. */
function madeIn(editor: Editor): Omit<Pieced, 'piece'> | undefined {
  const placed = only(editor);
  if (placed?.shape.way?.made === undefined || editor.state().fixed) return undefined;
  if (isLocked(editor.scene().family, placed.shape)) return undefined;
  const made = wayOnSheet(placed)?.made;
  return made && { placed, made };
}
/** What is shown now: as long as the shape is the only thing chosen. */
export function piecedIn(editor: Editor): Pieced | undefined {
  const { piecing } = editor.state();
  const found = piecing === undefined ? undefined : madeIn(editor);
  if (piecing === undefined || found?.placed.shape.id !== piecing.id) return undefined;
  const { piece } = piecing;
  return { ...found, piece: found.made.of[piece ?? -1] === undefined ? undefined : piece };
}

const movedWay = (way: Way, by: Point): Way => wayAt(way, (point) => add(point, by));
/** With one of them somewhere else. Nothing when no place would be left. */
const withMovedPiece = ({ how, of }: Made, index: number, by: Point): Way | undefined =>
  madeOf(
    of.map((way, i) => (i === index ? movedWay(way, by) : way)),
    how,
  );

export function pieceCommands(editor: Editor) {
  const choosePiece = (piece: number | undefined): void => {
    const { piecing } = editor.state();
    if (piecing !== undefined) editor.set({ piecing: { ...piecing, piece } });
  };
  const put = (placed: Placed, way: Way, group?: string): void => {
    editor.edit((page) => reshaped(page, placed, way), group === undefined ? {} : { group });
  };
  return {
    /** How the chosen shape was made of others. */
    madeBy: (): Combine | undefined => madeIn(editor)?.made.how,
    pieced: (): Pieced | undefined => piecedIn(editor),
    /** Makes it of the same forms in another way. Says whether something was left. */
    remake(how: Combine): boolean {
      const found = madeIn(editor);
      if (found === undefined) return true;
      const way = madeOf(found.made.of, how);
      if (way !== undefined) put(found.placed, way);
      return way !== undefined;
    },
    /** Shows the forms, so that each can be moved. */
    showPieces(): void {
      const found = madeIn(editor);
      if (found !== undefined)
        editor.set({
          piecing: { id: found.placed.shape.id, piece: undefined },
          shaping: undefined,
        });
    },
    endPieces(): void {
      if (editor.state().piecing !== undefined) editor.set({ piecing: undefined });
    },
    choosePiece,
    movePiece(by: Point): void {
      const now = piecedIn(editor);
      if (now?.piece === undefined) return;
      const way = withMovedPiece(now.made, now.piece, by);
      if (way !== undefined)
        put(now.placed, way, `${now.placed.shape.id} piece ${String(now.piece)}`);
    },
    /** Without one of them. The last one is an outline as any other. */
    removePiece(): void {
      const now = piecedIn(editor);
      if (now?.piece === undefined) return;
      const { how, of } = now.made;
      const left = of.filter((_, i) => i !== now.piece);
      const [first, second] = left;
      const way = second === undefined ? first : madeOf(left, how);
      if (way === undefined) return;
      put(now.placed, way);
      choosePiece(undefined);
    },
    /** Each of them is a shape again. The one furthest back keeps the text and the lines. */
    takeApart(): void {
      const found = madeIn(editor);
      const [first, ...others] = found?.made.of ?? [];
      if (found === undefined || first === undefined) return;
      const { placed } = found;
      const { id, look } = placed.shape;
      // Each comes right after the first one, so the one in front goes in first
      const all = others.reduceRight<{ page: Page; ids: ThingId[] }>(
        ({ page, ids }, way) => {
          const next = withTwin(page, placed, { way, look });
          return { page: next.page, ids: [next.id, ...ids] };
        },
        { page: editor.page(), ids: [] },
      );
      editor.set({ piecing: undefined });
      editor.edit(() => reshaped(all.page, placed, first), { select: [id, ...all.ids] });
    },
  };
}
type PieceCommands = ReturnType<typeof pieceCommands>;

/** The outline of each, to be taken hold of. */
export function pieceMarks({ made, piece }: Pieced, view: View): Mark[] {
  return made.of.map((way, i) =>
    mark('path', {
      d: pathText(mapped(pathOfWay(way), (point) => toScreen(view, point))),
      'data-piece': i,
      'data-part': i === piece ? 'piece-chosen' : 'piece',
      style: 'cursor: move',
    }),
  );
}

export function piecingAt(
  { editor }: DragTools,
  commands: PieceCommands,
  from: Pressed,
): Drag | undefined {
  const now = piecedIn(editor);
  const held =
    from.target instanceof Element ? from.target.closest<SVGElement>('[data-piece]') : null;
  const index = Number(held?.dataset['piece']);
  const way = now?.made.of[index];
  if (now === undefined || held === null || way === undefined) return undefined;
  const page = editor.page();
  const [start, corner] = [sheetAt(editor, from), boundsOfWay(way)];
  let last: Page = page;
  return {
    move(at) {
      const to = pointOnGrid(add(corner, minus(sheetAt(editor, at), start)), gridOf(page, at));
      const next = withMovedPiece(now.made, index, minus(to, corner));
      // Where nothing would be left, it stays as it was a moment ago
      if (next === undefined) return;
      last = reshaped(page, now.placed, next);
      editor.draft(last);
    },
    end(_, hasMoved) {
      editor.draft(undefined);
      if (hasMoved && last !== page) editor.edit(() => last);
      commands.choosePiece(index);
    },
    cancel() {
      editor.draft(undefined);
    },
  };
}

/** The keys while the forms are shown: Tab goes through them, the arrow keys move one, and Delete takes it away. */
export function piecingKey(
  editor: Editor,
  commands: PieceCommands,
  { key, shiftKey, ctrlKey, metaKey, altKey }: KeyboardEvent,
): boolean {
  const now = piecedIn(editor);
  if (now === undefined || ctrlKey || metaKey || altKey) return false;
  const { piece, made } = now;
  if (key === 'Escape' || key === 'Enter') {
    if (piece !== undefined && key === 'Escape') commands.choosePiece(undefined);
    else commands.endPieces();
    return true;
  }
  if (key === 'Tab') {
    const by = shiftKey ? -1 : 1;
    const next = piece === undefined ? (shiftKey ? made.of.length - 1 : 0) : piece + by;
    if (made.of[next] === undefined) {
      commands.endPieces();
      return false;
    }
    commands.choosePiece(next);
    return true;
  }
  if (piece === undefined) return false;
  const step = STEPS[key];
  if (step !== undefined) {
    const { grid, gridSize } = editor.page();
    const by = shiftKey || !grid ? 1 : gridSize;
    commands.movePiece({ x: step.x * by, y: step.y * by });
    return true;
  }
  if (key === 'Delete' || key === 'Backspace') {
    commands.removePiece();
    return true;
  }
  return false;
}
