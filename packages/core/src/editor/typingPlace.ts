/** Where the field for a text stands on the screen, and the buttons beside it. */
import type { ThingId } from '../brands';
import { add, type Box, type Point } from '../canvas/geometry';
import { toScreen } from '../canvas/view';
import { besideLine } from '../lines/route';
import type { TextLook, Thing } from '../model';
import { textBox } from '../shapes/place';
import type { Editor } from './editor';

type Place = { readonly box: Box; readonly look: TextLook };
/** The box on the sheet that the text has, before it is turned. */
export function placeOf(editor: Editor, thing: Thing): Place | undefined {
  const scene = editor.scene();
  if (thing.kind === 'line') {
    const points = scene.lines.get(thing.id)?.points ?? [];
    const spot: Point = add(besideLine(points, thing.textAt), thing.textBy);
    const look = (scene.lines.get(thing.id)?.ruled ?? thing).textLook;
    // It begins at its spot, ends there or goes over it, as the text does
    const { align, valign, inset } = look;
    const x = { left: inset.left, center: -70, right: -140 - inset.right }[align];
    const y = { top: inset.top, middle: -10, bottom: -20 - inset.bottom }[valign];
    return { look, box: { x: spot.x + x, y: spot.y + y, width: 140, height: 20 } };
  }
  const placed = scene.placed.get(thing.id);
  if (thing.kind !== 'shape' || placed === undefined) return undefined;
  const { box } = placed;
  const { beside } = thing.textLook;
  const area = textBox(placed);
  const wide = Math.max(area.width, 60);
  return {
    look: (placed.ruled ?? thing).textLook,
    box: {
      x: box.x + area.x + (area.width - wide) / 2 + beside.x * box.width,
      y: box.y + area.y + beside.y * box.height,
      width: wide,
      height: area.height,
    },
  };
}

/** Where a shape begins on the screen, from the top of the drawing. */
export function topOf(editor: Editor, id: ThingId): number | undefined {
  const box = editor.scene().placed.get(id)?.box;
  return box === undefined ? undefined : toScreen(editor.state().view, box).y;
}

const GAP = 8;
/** From a text so far below the top of its shape, the buttons would be too far away there. */
const FAR = 160;
/** Puts the buttons over the shape, over the field in a high one, or under it where there is no room, and never out of the drawing. */
export function putBeside(
  bar: HTMLElement,
  field: HTMLElement,
  host: HTMLElement,
  shapeTop: number | undefined,
): void {
  const [whole, own, from] = [host, field, bar.offsetParent ?? host].map((one) =>
    one.getBoundingClientRect(),
  );
  if (whole === undefined || own === undefined || from === undefined) return;
  bar.style.maxWidth = `${String(whole.width - 2 * GAP)}px`;
  const { offsetWidth: wide, offsetHeight: high } = bar;
  const top = whole.top + (shapeTop ?? Infinity);
  const isNear = top < own.top && own.top - top < FAR && top - high - GAP >= whole.top + GAP;
  const over = (isNear ? top : own.top) - high - GAP;
  const under = Math.min(own.bottom + GAP, whole.bottom - high - GAP);
  const x = Math.max(whole.left + GAP, Math.min(own.left, whole.right - wide - GAP));
  const y = over >= whole.top + GAP ? over : under;
  bar.style.left = `${String(x - from.left)}px`;
  bar.style.top = `${String(y - from.top)}px`;
}
