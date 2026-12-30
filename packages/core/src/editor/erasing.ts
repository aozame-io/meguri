/** Rubbing out what was drawn. It takes away from what goes by points, and from any other form only while that is chosen. */
import type { Point } from '../canvas/geometry';
import type { Drag, Pressed } from '../canvas/gestures';
import type { Page, Thing } from '../model';
import { erased, type Rubber } from '../shapes/erasing';
import type { Way } from '../shapes/knots';
import type { Placed } from '../shapes/place';
import { plainForm } from './combining';
import { sheetAt, type DragTools } from './drags';
import type { Editor } from './editor';
import { removed } from './edits';
import { outlineOnSheet, reshaped, wayOnSheet } from './ways';

const isFilled = ({ shape: { look } }: Placed): boolean =>
  look.fill !== undefined || look.gradient !== undefined || (look.paints ?? []).length > 0;

type Found = { readonly placed: Placed; readonly way: Way };
/** What the eraser can take away from: of what is chosen, or else of all that was drawn. */
function erasable(editor: Editor): Found[] {
  const chosen = new Set(editor.selection());
  const { order } = editor.scene();
  const isMeant = (thing: Thing): boolean =>
    chosen.size === 0 ? thing.kind === 'shape' && thing.way !== undefined : chosen.has(thing.id);
  return order.filter(isMeant).flatMap((thing) => {
    const placed = plainForm(editor, thing);
    const way = placed && (wayOnSheet(placed) ?? outlineOnSheet(placed));
    return placed === undefined || way === undefined ? [] : [{ placed, way }];
  });
}

function rubbed(page: Page, all: readonly Found[], rubber: Rubber): Page {
  return all.reduce((now, { placed, way }) => {
    const left = erased(way, rubber, isFilled(placed));
    if (left === way) return now;
    return left === undefined ? removed(now, [placed.shape.id]) : reshaped(now, placed, left);
  }, page);
}

export function eraseAt({ editor, guide }: DragTools, from: Pressed): Drag {
  const all = erasable(editor);
  const half = editor.state().sketching.eraser / 2;
  const points: Point[] = [sheetAt(editor, from)];
  return {
    move(at) {
      points.push(sheetAt(editor, at));
      guide({ trail: { points: [...points], width: half * 2 } });
    },
    end() {
      guide({});
      const page = editor.page();
      const next = rubbed(page, all, { points, half });
      if (next === page) return;
      const left = new Set(next.things.map(({ id }) => id));
      editor.edit(() => next, { select: editor.selection().filter((id) => left.has(id)) });
    },
    cancel() {
      guide({});
    },
  };
}
