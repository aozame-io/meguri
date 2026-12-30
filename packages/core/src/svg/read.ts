/** Turns an SVG into shapes that can be changed one by one: its forms, texts and pictures. */
import { NO_THING } from '../brands';
import { boxAround, minus, turnedCorners } from '../canvas/geometry';
import { newShape } from '../file/fresh';
import { elementsOf, parseXml, textIn, XmlError, type XmlElement } from '../file/xml';
import type { Shape } from '../model';
import { drawForm, drawPicture } from './forms';
import { bareSvg } from './isSvg';
import { lengthOf, linkOf, partOf } from './looks';
import { joinedWith, matrixOf, numbersIn, SAME, shifted, type Matrix } from './matrix';
import { sizeIn, type Drawing, type Place } from './place';
import { nameOf, passedOn, saidOf, sheetOf, type Values } from './rules';
import { drawText } from './texts';

/** More would make the editor slow, and a small file can ask for many by using parts of itself again and again. */
const MOST = 5000;
const DEEPEST = 100;

const FORMS: ReadonlySet<string> = new Set([
  'path',
  'rect',
  'circle',
  'ellipse',
  'line',
  'polyline',
  'polygon',
]);
const GROUPS: ReadonlySet<string> = new Set(['svg', 'g', 'a', 'switch', 'symbol']);

/** How large an SVG is. Where it says only one side, the other follows from the box that it is drawn in. */
function sizeOf(said: Values): SvgShapes['size'] | undefined {
  const box = numbersIn(said['viewBox'] ?? '');
  const [wide, high] = [box[2] ?? 0, box[3] ?? 0];
  const [width, height] = [lengthOf(said['width']), lengthOf(said['height'])];
  if (!(wide > 0 && high > 0))
    return width === undefined || height === undefined ? undefined : { width, height };
  const across = width ?? (height === undefined ? wide : (height * wide) / high);
  return { width: across, height: height ?? (across * high) / wide };
}
/** From the box that it is drawn in to the size that it has. */
function frameOf(said: Values): Matrix {
  const [left = 0, top = 0, wide = 0, high = 0] = numbersIn(said['viewBox'] ?? '');
  const size = sizeOf(said);
  if (!(wide > 0 && high > 0) || size === undefined) return SAME;
  const [across, down] = [size.width / wide, size.height / high];
  const least = Math.min(across, down);
  const isPulled = said['preserveAspectRatio']?.trim() === 'none';
  const [x, y] = isPulled ? [across, down] : [least, least];
  const room = { x: (size.width - wide * x) / 2, y: (size.height - high * y) / 2 };
  return [x, 0, 0, y, room.x - left * x, room.y - top * y];
}

function draw(element: XmlElement, place: Place, drawing: Drawing): void {
  drawing.left -= 1;
  if (drawing.left < 0 || place.depth > DEEPEST) return;
  const name = nameOf(element);
  const own = saidOf(element, drawing.sheet);
  if (own['display'] === 'none') return;
  const values = passedOn(place.values, own);
  const said = { ...own, ...values };
  const here: Place = {
    matrix: joinedWith(place.matrix, matrixOf(own['transform'])),
    values,
    opacity: place.opacity * partOf(own['opacity'], 1),
    depth: place.depth + 1,
  };
  if (GROUPS.has(name)) {
    const corner =
      name === 'svg' && place.depth > 0 ? shifted(sizeIn(own, 'x'), sizeIn(own, 'y')) : SAME;
    const inside = joinedWith(
      joinedWith(here.matrix, corner),
      name === 'svg' ? frameOf(own) : SAME,
    );
    elementsOf(element).forEach((one) => {
      draw(one, { ...here, matrix: inside }, drawing);
    });
    return;
  }
  if (name === 'use') {
    const used = drawing.byId.get(linkOf(element)?.replace(/^#/u, '') ?? '');
    const matrix = joinedWith(here.matrix, shifted(sizeIn(own, 'x'), sizeIn(own, 'y')));
    if (used !== undefined) draw(used, { ...here, matrix }, drawing);
    return;
  }
  if (values['visibility'] === 'hidden') return;
  const made =
    name === 'text'
      ? drawText(element, said, here, drawing)
      : [
          FORMS.has(name)
            ? drawForm(name, said, here, drawing)
            : name === 'image'
              ? drawPicture(element, said, here)
              : undefined,
        ];
  const { id } = element.attrs;
  made.forEach((shape) => {
    if (shape !== undefined) drawing.shapes.push(id === undefined ? shape : { ...shape, name: id });
  });
}

const put = (shape: Shape, { id, box }: Shape): Shape => ({
  ...shape,
  parent: id,
  box: { ...shape.box, ...minus(shape.box, box) },
});

export type SvgShapes = {
  /** In a group when there are several, which then comes first. They lie as in the picture, seen from its corner. */
  readonly shapes: readonly Shape[];
  /** The size of all of the picture, with the room around them. */
  readonly size: { readonly width: number; readonly height: number };
};
/** Nothing when there is nothing to see in it, or it is damaged. */
export function readSvg(text: string): SvgShapes | undefined {
  let root: XmlElement;
  try {
    root = parseXml(bareSvg(text));
  } catch (error) {
    if (error instanceof XmlError) return undefined;
    throw error;
  }
  const byId = new Map<string, XmlElement>();
  const blends = new Map<string, XmlElement>();
  const visit = (element: XmlElement): void => {
    const { id } = element.attrs;
    if (id !== undefined && !byId.has(id)) {
      byId.set(id, element);
      if (nameOf(element).endsWith('Gradient')) blends.set(id, element);
    }
    elementsOf(element).forEach(visit);
  };
  visit(root);
  const drawing: Drawing = { byId, blends, sheet: sheetOf(root), shapes: [], left: MOST };
  draw(root, { matrix: SAME, values: {}, opacity: 1, depth: 0 }, drawing);
  const { shapes } = drawing;
  const box = boxAround(shapes.flatMap((shape) => turnedCorners(shape.box, shape.rotation)));
  if (box === undefined) return undefined;
  const size = sizeOf(root.attrs) ?? { width: box.x + box.width, height: box.y + box.height };
  if (shapes.length === 1) return { shapes, size };
  const title = elementsOf(root).find((one) => nameOf(one) === 'title');
  const name = title === undefined ? '' : textIn(title).trim();
  const group = newShape('group', NO_THING, box);
  const inside = shapes.map((shape): Shape => put(shape, group));
  return { shapes: [name === '' ? group : { ...group, name }, ...inside], size };
}
