/** Bending a chosen line, and moving its text: by a drag, and with the fields and buttons of the panel. */
import { add, distance, minus, samePoint, type Point } from '../canvas/geometry';
import type { Drag, Pressed } from '../canvas/gestures';
import { pointOnGrid } from '../canvas/grid';
import type { Laid } from '../draw/scene';
import {
  awayFromWay,
  bendsOf,
  bentTo,
  textPlace,
  turnedAround,
  withoutBend,
  type Bend,
} from '../lines/bends';
import { isLevel } from '../lines/levels';
import { besideLine } from '../lines/route';
import type { Line, Page } from '../model';
import { bundleCommands } from './bundling';
import { gridOf, sheetAt, type DragTools } from './drags';
import type { Editor } from './editor';
import { withLine } from './edits';

/** The only thing that is chosen, when it is a line. */
function chosenLine(editor: Editor): Laid | undefined {
  const [id, second] = editor.selection();
  return id === undefined || second !== undefined ? undefined : editor.scene().lines.get(id);
}

/** So near it is meant to be straight, or in the middle: in pixels. */
const NEAR = 6;

/** A drag that changes the line, always counted from where the line was when it began. */
function changing(
  { editor }: DragTools,
  from: Pressed,
  { line }: Laid,
  change: (by: Point, at: Pressed) => Partial<Line>,
  settled = (next: Page): Page => next,
): Drag {
  const page = editor.page();
  const start = sheetAt(editor, from);
  let last: Page = page;
  return {
    move(at) {
      last = withLine(page, [line.id], change(minus(sheetAt(editor, at), start), at));
      editor.draft(last);
    },
    end(_, hasMoved) {
      editor.draft(undefined);
      if (hasMoved) editor.edit(() => settled(last));
    },
    cancel() {
      editor.draft(undefined);
    },
  };
}

/** The points of a line are kept as seen from the corner of what it lies in. */
const within = ({ origin }: Laid, via: readonly Point[]): Point[] =>
  via.map((point) => minus(point, origin));

/** `held`: where the line itself is held, and a new corner begins. Left out, it is taken by the handle. */
export function bending(
  tools: DragTools,
  from: Pressed,
  which: string,
  held?: Point,
): Drag | undefined {
  const laid = chosenLine(tools.editor);
  const bend = laid === undefined ? undefined : bendsOf(laid.line, laid.points)[Number(which)];
  if (laid === undefined || bend === undefined) return undefined;
  const { editor } = tools;
  const near = NEAR / editor.state().view.scale;
  const start = bend.kind === 'new' ? (held ?? bend.point) : bend.point;
  const page = editor.page();
  const way = (next: Page): readonly Point[] => editor.wayIn(next, laid.line.id);
  const withVia = (via: readonly Point[]): Page =>
    withLine(page, [laid.line.id], { via: within(laid, via) });
  // A corner that comes back to where the line would go without it is gone
  const without = bend.kind === 'piece' ? [] : withoutBend(laid.points, bend);
  const bare = bend.kind === 'piece' ? [] : way(withVia(without));
  return changing(
    tools,
    from,
    laid,
    (by, at) => {
      const to = pointOnGrid(add(start, by), gridOf(page, at));
      const isGone = bare.length > 0 && awayFromWay(bare, to) < near;
      return {
        via: within(
          laid,
          isGone ? without : isLevel(laid.line.leans) ? [to] : bentTo(laid.points, bend, to),
        ),
      };
    },
    // Where it goes as it would by itself, nothing holds it any more when its shapes move
    (next) => {
      const free = withVia([]);
      return sameWay(way(next), way(free)) ? free : next;
    },
  );
}
/** Which of the places that a line is taken by is meant at a point of it: the corner there, or the piece around it. */
export function bendNear({ line, points }: Laid, at: Point): number | undefined {
  const bends = bendsOf(line, points);
  const away = ({ kind, index, point }: Bend): number =>
    kind === 'corner'
      ? distance(point, at)
      : awayFromWay([points[index] ?? point, points[index + 1] ?? point], at);
  const corner = bends.findIndex((bend) => bend.kind === 'corner' && away(bend) < NEAR);
  if (corner !== -1) return corner;
  const least = Math.min(...bends.map(away));
  const found = bends.findIndex((bend) => away(bend) === least);
  return found === -1 ? undefined : found;
}
const sameWay = (a: readonly Point[], b: readonly Point[]): boolean =>
  a.length === b.length && a.every((point, i) => samePoint(point, b[i] ?? HERE));
const HERE: Point = { x: 0, y: 0 };

export const textSpot = ({ line, points }: Laid): Point =>
  add(besideLine(points, line.textAt), line.textBy);

export function movingText(tools: DragTools, from: Pressed): Drag | undefined {
  const laid = chosenLine(tools.editor);
  if (laid === undefined) return undefined;
  const spot = textSpot(laid);
  return changing(tools, from, laid, (by, at) =>
    textPlace(laid.points, add(spot, by), at.mod ? 0 : NEAR / tools.editor.state().view.scale),
  );
}

const longest = (bends: readonly Bend[], points: readonly Point[]): Bend | undefined => {
  const size = ({ index }: Bend): number =>
    distance(points[index] ?? { x: 0, y: 0 }, points[index + 1] ?? { x: 0, y: 0 });
  return bends
    .filter(({ kind }) => kind !== 'corner')
    .reduce<Bend | undefined>(
      (best, one) => (best === undefined || size(one) > size(best) ? one : best),
      undefined,
    );
};

const cornersOf = ({ line, origin }: Laid): Point[] => line.via.map((point) => add(point, origin));

export function bendCommands(editor: Editor) {
  const lines = (): string[] =>
    editor.chosen().flatMap(({ id, kind }) => (kind === 'line' ? id : []));
  const put = (laid: Laid, via: readonly Point[], group?: string): void => {
    editor.edit(
      (page) => withLine(page, [laid.line.id], { via: within(laid, via) }),
      group === undefined ? {} : { group },
    );
  };
  return {
    ...bundleCommands(editor),
    turnAround(): void {
      editor.edit((page) => turnedAround(page, lines()));
    },
    /** Whether a chosen line was bent by hand. */
    isBent: (): boolean =>
      editor.chosen().some((thing) => thing.kind === 'line' && thing.via.length > 0),
    /** Lets the lines find their own way again. */
    straighten(): void {
      editor.edit((page) => withLine(page, lines(), { via: [] }));
    },
    /** The points that the only chosen line goes through, on the sheet. */
    corners(): Point[] {
      const laid = chosenLine(editor);
      return laid === undefined ? [] : cornersOf(laid);
    },
    /** A corner in the longest piece of the line, one step beside it. */
    addCorner(): void {
      const laid = chosenLine(editor);
      if (laid === undefined) return;
      const bend = longest(bendsOf(laid.line, laid.points), laid.points);
      if (bend === undefined) return;
      const step = 2 * Math.max(10, editor.page().gridSize);
      const to = add(bend.point, { x: step, y: step });
      put(laid, isLevel(laid.line.leans) ? [to] : bentTo(laid.points, bend, to));
    },
    /** Puts a corner somewhere else; with no place it is taken away. */
    putCorner(index: number, point: Point | undefined): void {
      const laid = chosenLine(editor);
      if (laid === undefined) return;
      const next = cornersOf(laid).flatMap((one, i) => (i === index ? (point ?? []) : one));
      put(laid, next, point === undefined ? undefined : `${laid.line.id} corner ${String(index)}`);
    },
  };
}
