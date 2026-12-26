/** Where the field for a text stands on the screen, and the buttons beside it. */
import { add, type Box, type Point } from '../canvas/geometry';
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
    return {
      look: (scene.lines.get(thing.id)?.ruled ?? thing).textLook,
      box: { x: spot.x - 70, y: spot.y - 10, width: 140, height: 20 },
    };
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

const GAP = 8;
/** Puts the buttons over the field, or under it where there is no room, and never out of the drawing. */
export function putBeside(bar: HTMLElement, field: HTMLElement, host: HTMLElement): void {
  const [whole, own, from] = [host, field, bar.offsetParent ?? host].map((one) =>
    one.getBoundingClientRect(),
  );
  if (whole === undefined || own === undefined || from === undefined) return;
  bar.style.maxWidth = `${String(whole.width - 2 * GAP)}px`;
  const { offsetWidth: wide, offsetHeight: high } = bar;
  const over = own.top - high - GAP;
  const under = Math.min(own.bottom + GAP, whole.bottom - high - GAP);
  const x = Math.max(whole.left + GAP, Math.min(own.left, whole.right - wide - GAP));
  const y = over >= whole.top + GAP ? over : under;
  bar.style.left = `${String(x - from.left)}px`;
  bar.style.top = `${String(y - from.top)}px`;
}
