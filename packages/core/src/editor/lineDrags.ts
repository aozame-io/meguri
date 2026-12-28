/** Drags of a line: from a shape to where it goes, and of one of its ends to another place. */
import { minus, type Box, type Point } from '../canvas/geometry';
import type { Drag } from '../canvas/gestures';
import { tableAt } from '../database/only';
import { newLine, routeFor } from '../file/fresh';
import type { End, Page } from '../model';
import { joinsIn } from '../workflow/joining';
import { gridOf, sheetAt, type DragTools } from './drags';
import type { Editor } from './editor';
import { inserted, withLine } from './edits';
import { withPassage } from './passageFor';
import { aimAt } from './ports';
import { likeStandardLine } from './standard';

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
  { editor, guide, workflow, tables }: DragTools,
  from: End,
  { click, ended }: { click?: () => void; ended?: (line: Ended) => void } = {},
): Drag {
  const page = editor.page();
  const scene = editor.scene();
  const fresh = newLine(editor.layer(), from, from, routeFor(editor.diagram()));
  const line = likeStandardLine(editor, fresh);
  const between = tables?.();
  const mayJoin = between?.canRefer ?? joinsIn(page, workflow?.());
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
        if (between !== undefined) {
          between.refer({ from: from.thing, to: made.to.thing }, made.to.point);
          ended?.({ line: line.id, to: made.to });
          return;
        }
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
  { editor, guide, workflow, tables, stays }: DragTools,
  which: 'from' | 'to',
): Drag | undefined {
  const page = editor.page();
  const scene = editor.scene();
  const [id] = editor.selection();
  const laid = id === undefined ? undefined : scene.lines.get(id);
  if (id === undefined || laid === undefined) return undefined;
  const joins = joinsIn(page, workflow?.());
  const isAtTable = (end: string | undefined): boolean => tableAt(scene.family, end) !== undefined;
  const mayJoin = (ends: { from: string | undefined; to: string | undefined }): boolean =>
    tables?.() === undefined ? joins(ends) : isAtTable(ends.from) && isAtTable(ends.to);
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
      const isElsewhere = stays?.() === true && own.thing !== ends[which];
      const isRefused = isElsewhere || !mayJoin({ ...ends, [which]: own.thing });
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
