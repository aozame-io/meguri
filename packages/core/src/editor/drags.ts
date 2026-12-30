/** What the drags on the drawing do. Each shows a page that is no edit yet, and makes it one when it ends. */
import { NO_THING, type ThingId } from '../brands';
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
import { tidy } from '../canvas/marks';
import { framed, without } from '../canvas/selection';
import { snappedEdges } from '../canvas/snapping';
import { toSheet } from '../canvas/view';
import { boundsOf } from '../draw/scene';
import type { Page, Shape } from '../model';
import { NO_GUIDES } from '../pageGuides';
import { spotOf } from '../shapes/tables';
import type { WorkflowRules } from '../workflow/workflow';
import { outerOnly } from './boards';
import type { Commands } from './commands';
import { topmost } from './copies';
import type { Editor } from './editor';
import { underPointer } from './leaning';
import type { Guides } from './overlay';
import { meant } from './picking';
import { scaledWhole } from './scaling';
import { placedAt, turnedTo } from './sizes';
import { guidesSeen, standing } from './standing';

/** How near an edge has to come to another to line up with it, in pixels. */
export const SNAP = 6;
export type DragTools = {
  editor: Editor;
  guide: (guides: Guides) => void;
  /** What the app lets be joined. */
  workflow?: (() => WorkflowRules | undefined) | undefined;
  /** Whether a line stays at the things that it joins. */
  stays?: () => boolean;
  /** What a new frame is called. */
  frameName?: () => string;
  /** Where only tables of a database come to the page: a line between two makes the one refer to the other. */
  tables?: () => Pick<Commands, 'canRefer' | 'refer'> | undefined;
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
  const [only] = ids;
  const single = ids.length === 1 && only !== undefined ? scene.placed.get(only) : undefined;
  // The handles are where they are seen on a shape that is turned in space
  const placeOf = underPointer(scene, single?.shape.id);
  const start = placeOf(sheetAt(editor, from));
  const boxes = new Map<string, Box>(
    ids.flatMap((id) => {
      const placed = scene.placed.get(id);
      return placed === undefined ? [] : [[id, placed.box]];
    }),
  );
  const whole = single?.box ?? editor.bounds(ids);
  const around = standing(scene, topmost(page, ids)).others;
  const places = guidesSeen(editor);
  const frame = scene.placed.get(single?.shape.parent ?? NO_THING)?.shape;
  const [across, down] = HANDLES[handle];
  // Then lines and letters grow as well, and nothing is pulled out of shape
  const scales = editor.state().tool === 'scale';
  let last = page;
  return {
    move(at) {
      if (whole === undefined) return;
      const grid = gridOf(page, at, frame);
      const by = minus(placeOf(sheetAt(editor, at)), start);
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
      const said = [to.width, to.height].map((size) => String(tidy(size))).join(' × ');
      guide({ lines: onto.lines, spaces: onto.sizes, says: said });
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
export function turning({ editor, guide }: DragTools, from: Pressed): Drag | undefined {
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
      const turn = onGrid(angle, at.shift ? 15 : 1);
      last = turnedTo(page, [id], turn);
      guide({ says: `${String(((turn % 360) + 360) % 360)}°` });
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

/** Draws a frame, and chooses what is wholly in it. With Alt and Shift that is no longer chosen. */
export function framing({ editor, guide }: DragTools, from: Pressed): Drag {
  const start = sheetAt(editor, from);
  const before = editor.selection();
  const scene = editor.scene();
  const inside = (marquee: Box): ThingId[] => {
    const found = scene.order.flatMap((thing) => {
      const isWhole = thing.kind !== 'layer' && spotOf(scene.family, thing) === undefined;
      const box = isWhole ? boundsOf(scene, thing.id) : undefined;
      const id =
        box !== undefined && holdsBox(marquee, box) ? meant(scene, thing.id, []) : undefined;
      return id ?? [];
    });
    return outerOnly(scene.family, [...new Set(found)]);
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
