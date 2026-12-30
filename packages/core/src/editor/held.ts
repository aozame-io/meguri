/** The line of the only thing that is chosen, around a shape or between two, for what is pulled on it. */
import type { Border } from '../border';
import {
  add,
  middle,
  minus,
  turned,
  type Box,
  type Point,
  type ScreenPoint,
} from '../canvas/geometry';
import { toScreen, type View } from '../canvas/view';
import { lineAround } from '../draw/lineMark';
import { borderArea, shapePath } from '../draw/thingMarks';
import type { Look } from '../look';
import type { Line, Shape } from '../model';
import { canPaint } from '../paint';
import type { Path } from '../shapes/path';
import { isLocked } from '../shapes/place';
import type { Editor } from './editor';

type Stands = { readonly box: Box; readonly rotation: number };
export type Held = Stands & {
  readonly thing: Shape | Line;
  /** Nothing where the line is a form of its own, or there is none. */
  readonly border: Border | undefined;
  readonly path: () => Path;
  /** The box that the paints over the line go through, in that of the thing. */
  readonly area: () => Box | undefined;
};

const bordered = ({ look }: { readonly look: Look }): Border | undefined =>
  look.stroke === undefined ? undefined : look.border;
/** A line between shapes has no box of its own: its places are those of the sheet. */
const SHEET: Stands = { box: { x: 0, y: 0, width: 0, height: 0 }, rotation: 0 };

export function heldIn(editor: Editor): Held | undefined {
  const [id, second] = editor.selection();
  if (id === undefined || second !== undefined) return undefined;
  const { family, lines, placed } = editor.scene();
  const [laid, at] = [lines.get(id), placed.get(id)];
  const thing = laid?.line ?? at?.shape;
  if (thing === undefined || isLocked(family, thing)) return undefined;
  if (laid !== undefined) {
    const { line } = laid;
    return {
      ...SHEET,
      thing: line,
      border:
        line.body === undefined && line.look.sketch === undefined ? bordered(line) : undefined,
      path: () => lineAround(laid)?.way ?? [],
      area: () => lineAround(laid)?.area,
    };
  }
  if (at === undefined) return undefined;
  return {
    box: at.box,
    rotation: at.rotation,
    thing: at.shape,
    border: canPaint(at.shape) ? bordered(at.shape) : undefined,
    path: () => shapePath(at),
    area: () => borderArea(at),
  };
}

/** From a place in the box of a thing to one on the screen. */
export const shownIn =
  ({ box, rotation }: Stands, view: View) =>
  (place: Point): ScreenPoint =>
    toScreen(view, turned(add(box, place), middle(box), rotation));
/** A place on the sheet as one in the box of the thing. */
export const inBox = ({ box, rotation }: Stands, at: Point): Point =>
  minus(turned(at, middle(box), -rotation), box);
