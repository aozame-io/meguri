/** Making shapes of the pieces that several cut each other into: a stroke over some joins them, and with Alt they go. */
import type { ThingId } from '../brands';
import type { Point } from '../canvas/geometry';
import type { Drag, Pressed } from '../canvas/gestures';
import type { Page } from '../model';
import { piecesIn } from '../shapes/combine';
import { dividedForms, madeOf, waysOfPath, type Cell } from '../shapes/dividing';
import { isInside, outlineOf } from '../shapes/inside';
import { pathOfWay, type Way } from '../shapes/knots';
import type { Path } from '../shapes/path';
import type { Placed } from '../shapes/place';
import { withTwin } from './carving';
import { formsChosen } from './combining';
import { sheetAt, type DragTools } from './drags';
import { removed } from './edits';
import { reshaped, wayOnSheet } from './ways';

type Form = { readonly placed: Placed; readonly path: Path };
/** Without what it is made of: that is no longer how it came about. */
const plainWay = (way: Way): Way => ({ ...way, made: undefined });

/** The page with those cells out of all forms, and as one shape of their own unless they go. */
function built(
  page: Page,
  forms: readonly Form[],
  { cells, others }: { cells: readonly Cell[]; others: readonly Cell[] },
  isGone: boolean,
) {
  const [first] = cells;
  const ways = cells.map(({ way }) => way);
  const left = forms.map(({ placed, path }, i) => {
    // What is left only behind another form would lie there unseen
    const isHidden = cells.some(({ top }) => top === i) && !others.some(({ top }) => top === i);
    if (isHidden) return { placed, way: undefined };
    const own = wayOnSheet(placed) ?? waysOfPath(path);
    return { placed, way: own && madeOf([own, ...ways], 'subtract') };
  });
  const whole = first === undefined || isGone ? undefined : madeOf(ways, 'unite');
  // The shape that is in front where the stroke began gives the look, and the shape itself when nothing else of it is left
  const giver = left[first?.top ?? -1];
  const chosen: ThingId[] = [];
  const next = left.reduce((now, one) => {
    const { placed, way } = one;
    const { id, look } = placed.shape;
    const joined = one === giver ? whole : undefined;
    if (way === undefined && joined === undefined) return removed(now, [id]);
    chosen.push(id);
    if (way === undefined && joined !== undefined) return reshaped(now, placed, plainWay(joined));
    if (joined === undefined) return way === undefined ? now : reshaped(now, placed, plainWay(way));
    const twin = withTwin(now, placed, { way: plainWay(joined), look });
    chosen.push(twin.id);
    return way === undefined ? twin.page : reshaped(twin.page, placed, plainWay(way));
  }, page);
  return { page: next, chosen };
}

/** Nothing when no such piece is pressed. */
export function buildAt({ editor, guide }: DragTools, from: Pressed): Drag | undefined {
  const forms = formsChosen(editor);
  const cells = dividedForms(forms.map(({ path }) => path)).map(({ way, top }) => ({
    way,
    top,
    outline: outlineOf(piecesIn(pathOfWay(way))),
  }));
  const cellAt = (point: Point) => cells.find(({ outline }) => isInside(outline, point));
  const first = cellAt(sheetAt(editor, from));
  if (first === undefined) return undefined;
  const taken = new Set([first]);
  let isGone = from.alt;
  const show = (): void => {
    guide({ cells: { ways: [...taken].map(({ way }) => way), isGone } });
  };
  show();
  return {
    move(at) {
      const found = cellAt(sheetAt(editor, at));
      if (found !== undefined) taken.add(found);
      isGone = at.alt;
      show();
    },
    end(at) {
      guide({});
      const { page, chosen } = built(
        editor.page(),
        forms,
        { cells: [...taken], others: cells.filter((cell) => !taken.has(cell)) },
        at.alt,
      );
      editor.edit(() => page, { select: chosen });
      // With one left there is nothing more to build of
      if (chosen.length < 2) editor.set({ tool: 'select' });
    },
    cancel() {
      guide({});
    },
  };
}
