import { borderReach } from '../border';
/** The box around a drawing with its texts and shadows, which may be wider than the shapes and reach beyond the lines. */
import { add, boxAround, grow, type Box } from '../canvas/geometry';
import { castReach } from '../effects';
import { besideLine } from '../lines/route';
import { asRuled, cornersOn, type Placed } from '../shapes/place';
import { isVertical } from '../textFlow';
import { alongRoom } from './alongText';
import { cutBox } from './cutting';
import { boundsOfAll, type Laid, type Scene } from './scene';
import { broken, guessed, type Measure } from './text';
import { heightOf } from './textLines';
import { textAround } from './textMarks';

export function lineTextBox(laid: Laid, measure: Measure): Box | undefined {
  const { points, said } = laid;
  const line = laid.ruled ?? laid.line;
  const text = said?.text ?? line.text;
  if (text.length === 0) return undefined;
  if (line.textLook.along !== undefined) {
    const around = boxAround(points);
    return around && alongRoom(text, line.textLook, around);
  }
  const lines = broken(text, line.textLook, measure);
  const width = Math.max(0, ...lines.map((one) => one.width));
  const height = heightOf(lines);
  const at = add(besideLine(points, line.textAt), line.textBy);
  const shift = { left: 1, center: 0, right: -1 }[line.textLook.align];
  return { x: at.x + ((shift - 1) * width) / 2, y: at.y - height / 2, width, height };
}
/** What a shadow of its own needs, and a line outside of the edge; the usual ones are within the edge of a picture. */
function shadowBox(placed: Placed): Box | undefined {
  const { shape, box, rotation } = asRuled(placed);
  const reach = Math.max(castReach(shape.look), borderReach(shape.look));
  const around = reach === 0 ? undefined : boxAround(cornersOn({ shape, box, rotation }));
  return around && grow(around, reach);
}
function shapeTextBox(placed: Placed, measure: Measure): Box | undefined {
  const { shape, box, rotation, said } = asRuled(placed);
  // One that is turned mostly stays within the box of its shape
  const text = said?.text ?? shape.text;
  if (text.length > 0 && shape.textLook.along !== undefined && shape.textLook.unseen !== true) {
    const around = boxAround(cornersOn({ shape, box, rotation }));
    return around && alongRoom(text, shape.textLook, around);
  }
  if (
    text.length === 0 ||
    shape.textLook.unseen === true ||
    rotation !== 0 ||
    shape.textLook.sideways ||
    isVertical(shape.textLook)
  )
    return undefined;
  return textAround(text, shape.textLook, box, measure);
}

/** Where the letters of a shape are. */
export const textInside = (placed: Placed, measure: Measure): Box | undefined =>
  shapeTextBox(placed, measure);

/** The name that is written beside a shape, as below a logo, which its box knows nothing of. */
export const nameBeside = (placed: Placed, measure: Measure): Box | undefined => {
  const { x, y } = asRuled(placed).shape.textLook.beside;
  return x === 0 && y === 0 ? undefined : shapeTextBox(placed, measure);
};

/** Whether it is all text, as one on a line is: without a size of its own, nothing of it can be pulled. */
export const isBareText = (placed: Placed | undefined): boolean =>
  placed?.shape.placed !== undefined && placed.box.width === 0 && placed.box.height === 0;
/** What stands for the box of such a text. It is only a frame around it, so about is good enough. */
export const seenBox = (placed: Placed): Placed => {
  const box = isBareText(placed) ? shapeTextBox(placed, guessed) : undefined;
  return box === undefined ? placed : { ...placed, box: grow(box, 3) };
};

export function boundsWithTexts(scene: Scene, measure: Measure): Box | undefined {
  const texts = [
    ...[...scene.lines].map(([id, line]) => cutBox(scene, id, lineTextBox(line, measure))),
    ...[...scene.placed].flatMap(([id, placed]) =>
      [shapeTextBox(placed, measure), shadowBox(placed)].map((box) => cutBox(scene, id, box)),
    ),
  ];
  const boxes = [boundsOfAll(scene), ...texts].flatMap((box) => box ?? []);
  return boxAround(boxes.flatMap((box) => [box, { x: box.x + box.width, y: box.y + box.height }]));
}
