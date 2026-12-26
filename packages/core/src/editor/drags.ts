/** What the drags on the drawing do. Each shows a page that is no edit yet, and makes it one when it ends. */
import {
  add,
  bearing,
  boxFrom,
  holdsBox,
  middle,
  minus,
  type Box,
  type Point,
} from '../canvas/geometry';
import type { Drag, Pressed } from '../canvas/gestures';
import { onGrid } from '../canvas/grid';
import { follows, HANDLES, resized, type Handle } from '../canvas/handles';
import { framed, without } from '../canvas/selection';
import { snappedEdges } from '../canvas/snapping';
import { toSheet } from '../canvas/view';
import { boundsOf } from '../draw/scene';
import { newLine, routeFor } from '../file/fresh';
import type { End, Page, Shape } from '../model';
import { NO_GUIDES } from '../pageGuides';
import { spotOf } from '../shapes/tables';
import { joinsIn } from '../workflow/joining';
import type { WorkflowRules } from '../workflow/workflow';
import { topmost } from './copies';
import type { Editor } from './editor';
import { inserted, withLine } from './edits';
import type { Guides } from './overlay';
import { withPassage } from './passageFor';
import { meant } from './picking';
import { aimAt } from './ports';
import { scaledWhole } from './scaling';
import { placedAt, turnedTo } from './sizes';
import { likeStandardLine } from './standard';
import { guidesSeen, standing } from './standing';

/** How near an edge has to come to another to line up with it, in pixels. */
export const SNAP = 6;
export type DragTools = {
  editor: Editor;
  guide: (guides: Guides) => void;
  /** What the app lets be joined. */
  workflow?: (() => WorkflowRules | undefined) | undefined;
};

/** Size of the grid that things keep to, in a frame with squares that of those; none while Ctrl or ⌘ is held. */
export const gridOf = (page: Page, at?: Pressed, frame?: Pick<Shape, 'squares'>): number =>
  at?.mod === true ? 0 : (frame?.squares ?? (page.grid ? page.gridSize : 0));
export const sheetAt = (editor: Editor, at: Pressed): Point => toSheet(editor.state().view, at.at);

/** Pulls what is chosen larger or smaller. */
export function resizing({ editor, guide }: DragTools, from: Pressed, handle: Handle): Drag {
  const page = editor.page();
  const scene = editor.scene();
  const ids = editor.selection();
  const start = sheetAt(editor, from);
  const [only] = ids;
  const single = ids.length === 1 && only !== undefined ? scene.placed.get(only) : undefined;
  const boxes = new Map<string, Box>(
    ids.flatMap((id) => {
      const placed = scene.placed.get(id);
      return placed === undefined ? [] : [[id, placed.box]];
    }),
  );
  const whole = single?.box ?? editor.bounds(ids);
  const around = standing(scene, topmost(page, ids)).others;
  const places = guidesSeen(editor);
  const frame = scene.placed.get(single?.shape.parent ?? '')?.shape;
  const [across, down] = HANDLES[handle];
  // Then lines and letters grow as well, and nothing is pulled out of shape
  const scales = editor.state().tool === 'scale';
  let last = page;
  return {
    move(at) {
      if (whole === undefined) return;
      const grid = gridOf(page, at, frame);
      const by = minus(sheetAt(editor, at), start);
      const rotation = single?.rotation ?? 0;
      const keepsRatio = scales || at.shift || single?.shape.shape === 'image';
      const flat = resized(whole, handle, by, {
        rotation,
        keepsRatio,
        fromMiddle: at.alt,
        snap: (length) => onGrid(length, grid),
      });
      // Something to line up with comes before the grid, where each edge goes its own way
      const isFree = rotation === 0 && !keepsRatio && !at.alt && !at.mod;
      const onto = snappedEdges(resized(whole, handle, by), isFree ? around : [], {
        reach: SNAP / editor.state().view.scale,
        pulls: { x: across, y: down },
        places: isFree ? places : NO_GUIDES,
      });
      const to = {
        ...flat,
        ...(onto.axes.includes('x') ? { x: onto.box.x, width: onto.box.width } : {}),
        ...(onto.axes.includes('y') ? { y: onto.box.y, height: onto.box.height } : {}),
      };
      guide({ lines: onto.lines });
      last = scales
        ? scaledWhole(page, scene, ids, { from: whole, to })
        : placedAt(
            page,
            new Map(
              Array.from(boxes, ([id, box]) => [
                id,
                single === undefined ? follows(box, whole, to) : to,
              ]),
            ),
          );
      editor.draft(last);
    },
    end(_, hasMoved) {
      guide({});
      if (hasMoved) editor.edit(() => last);
    },
    cancel() {
      guide({});
      editor.draft(undefined);
    },
  };
}

/** Turns the chosen shape around its middle. */
export function turning({ editor }: DragTools, from: Pressed): Drag | undefined {
  const page = editor.page();
  const [id] = editor.selection();
  const placed = id === undefined ? undefined : editor.scene().placed.get(id);
  if (id === undefined || placed === undefined) return undefined;
  const center = middle(placed.box);
  const start = bearing(center, sheetAt(editor, from));
  let last = page;
  return {
    move(at) {
      const angle = placed.rotation + bearing(center, sheetAt(editor, at)) - start;
      last = turnedTo(page, [id], onGrid(angle, at.shift ? 15 : 1));
      editor.draft(last);
    },
    end(_, hasMoved) {
      if (hasMoved) editor.edit(() => last);
    },
    cancel() {
      editor.draft(undefined);
    },
  };
}

/** Draws a frame, and chooses what is wholly in it. With Alt and Shift that is no longer chosen. */
export function framing({ editor, guide }: DragTools, from: Pressed): Drag {
  const start = sheetAt(editor, from);
  const before = editor.selection();
  const scene = editor.scene();
  const inside = (marquee: Box): string[] => {
    const found = scene.order.flatMap((thing) => {
      const isWhole = thing.kind !== 'layer' && spotOf(scene.family, thing) === undefined;
      const box = isWhole ? boundsOf(scene, thing.id) : undefined;
      const id =
        box !== undefined && holdsBox(marquee, box) ? meant(scene, thing.id, []) : undefined;
      return id ?? [];
    });
    return [...new Set(found)];
  };
  return {
    move(at) {
      const marquee = boxFrom(start, sheetAt(editor, at));
      const found = inside(marquee);
      editor.select(at.alt && at.shift ? without(before, found) : framed(before, found, at.shift));
      guide({ marquee });
    },
    end(at, hasMoved) {
      guide({});
      if (!hasMoved && !at.shift) editor.select([]);
    },
    cancel() {
      guide({});
      editor.select(before);
    },
  };
}

const NEAR = 12;
/** How near a fixed place of a shape a line has to come to be held there: in pixels, at every zoom. */
export const nearOf = (editor: Editor, touch: boolean): number =>
  (touch ? 2 * NEAR : NEAR) / editor.state().view.scale;

export type Ended = {
  /** The line that is there now, and whether it ends at a shape. */
  readonly line: string;
  readonly to: End;
};
/** Draws a line from a shape or a free point to where the pointer goes. `click` is a press that went nowhere. */
export function linking(
  { editor, guide, workflow }: DragTools,
  from: End,
  { click, ended }: { click?: () => void; ended?: (line: Ended) => void } = {},
): Drag {
  const page = editor.page();
  const scene = editor.scene();
  const fresh = newLine(editor.layer(), from, from, routeFor(editor.diagram()));
  const line = likeStandardLine(editor, fresh);
  const mayJoin = joinsIn(page, workflow?.());
  let last: { page: Page; to: End } | undefined;
  // A line back to its own shape is meant only after the pointer was outside of it
  let hasLeft = from.thing === undefined;
  const stop = (): void => {
    guide({});
    editor.draft(undefined);
  };
  return {
    move(at) {
      const { end, over } = aimAt(scene, sheetAt(editor, at), {
        near: nearOf(editor, at.touch),
        scale: editor.state().view.scale,
        grid: gridOf(page, at),
        without: hasLeft ? undefined : from.thing,
      });
      const self = from.thing === undefined ? undefined : scene.placed.get(from.thing);
      hasLeft ||= self !== undefined && over !== self && isAway(self.box, sheetAt(editor, at));
      const next = inserted(page, [withPassage(scene, { ...line, to: end })]);
      const isRefused = !mayJoin({ from: from.thing, to: end.thing });
      // The line follows the pointer all the same, and is gone when it is let go there
      last = isRefused ? undefined : { page: next, to: end };
      guide(isRefused ? { refused: over } : { target: over });
      editor.draft(next);
    },
    end(_, hasMoved) {
      stop();
      if (!hasMoved) click?.();
      else if (last !== undefined) {
        const made = last;
        editor.edit(() => made.page, { select: [line.id] });
        ended?.({ line: line.id, to: made.to });
      }
    },
    cancel: stop,
  };
}
const isAway = (box: Box, { x, y }: Point): boolean =>
  x < box.x || y < box.y || x > box.x + box.width || y > box.y + box.height;

/** Takes an end of a line to another place. */
export function reconnecting(
  { editor, guide, workflow }: DragTools,
  which: 'from' | 'to',
): Drag | undefined {
  const page = editor.page();
  const scene = editor.scene();
  const [id] = editor.selection();
  const laid = id === undefined ? undefined : scene.lines.get(id);
  if (id === undefined || laid === undefined) return undefined;
  const mayJoin = joinsIn(page, workflow?.());
  let last = page;
  const stop = (): void => {
    guide({});
    editor.draft(undefined);
  };
  return {
    move(at) {
      const { end, over } = aimAt(scene, sheetAt(editor, at), {
        near: nearOf(editor, at.touch),
        scale: editor.state().view.scale,
        grid: gridOf(page, at),
      });
      // The points of a line are counted from the corner of what it lies in
      const own = end.point === undefined ? end : { ...end, point: minus(end.point, laid.origin) };
      const next = withLine(page, [id], { [which]: own });
      const { from, to } = laid.line;
      const ends = { from: from.thing, to: to.thing };
      const isRefused = !mayJoin({ ...ends, [which]: own.thing });
      last = isRefused ? page : next;
      guide(isRefused ? { refused: over } : { target: over });
      editor.draft(next);
    },
    end(_, hasMoved) {
      stop();
      if (hasMoved) editor.edit(() => last);
    },
    cancel: stop,
  };
}

/** Where a new shape goes that is let go at a point: its middle there, its corner on the grid. */
export function boxAt(page: Page, point: Point, size: { width: number; height: number }): Box {
  const corner = add(point, { x: -size.width / 2, y: -size.height / 2 });
  const grid = gridOf(page);
  return { x: onGrid(corner.x, grid), y: onGrid(corner.y, grid), ...size };
}
/** How far something goes for its middle to come there, in steps of the grid. */
export const onGridBy = (page: Page, to: Point, from: Point): Point => ({
  x: onGrid(to.x - from.x, page.gridSize),
  y: onGrid(to.y - from.y, page.gridSize),
});
