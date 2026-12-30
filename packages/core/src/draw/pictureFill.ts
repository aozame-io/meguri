/** A picture as a paint over the fill of a shape, once or side by side, as marks. */
import { mark, tidyPart, type Mark } from '../canvas/marks';
import type { Size } from '../canvas/view';
import { nameFor } from '../id';
import type { Paint } from '../paint';
import { wholePicture } from './pictureMarks';

/** More of them slow the drawing down, and are too small to be seen. */
const MOST = 1000;

const names = new Map<string, string>();
/** A short name that goes by what is in the picture. Each is looked through once. */
function nameOf(image: string): string {
  const before = names.get(image);
  if (before !== undefined) return before;
  // Long texts, which would never be let go of
  if (names.size > 100) names.clear();
  const name = `meguri-tile-${nameFor(image)}`;
  names.set(image, name);
  return name;
}

/** One picture, used in many places: a file holds it once, and the graphics card has one texture of it. */
function tiles(paint: Paint, image: string, { width, height }: Size, middle: Size): Mark[] {
  const { wide = 100, high = 100, scale = 1 } = paint;
  const count = (width / (wide * scale) + 1) * (height / (high * scale) + 1);
  const by = scale * Math.sqrt(Math.max(1, count / MOST));
  const [across, down] = [wide * by, high * by];
  const [left, top] = [middle.width - width / 2, middle.height - height / 2];
  const id = `${nameOf(image)}-${String(Math.round(across * 100))}`;
  const one = { width: across, height: down, href: image, preserveAspectRatio: 'none' };
  return [
    mark('defs', {}, [mark('image', { id, x: 0, y: 0, ...one })]),
    ...Array.from({ length: Math.ceil(height / down) }, (_, row) => row).flatMap((row) =>
      Array.from({ length: Math.ceil(width / across) }, (_, column) =>
        mark('use', {
          href: `#${id}`,
          transform: `translate(${String(tidyPart(left + column * across))} ${String(tidyPart(top + row * down))})`,
        }),
      ),
    ),
  ];
}

/** Turned around the middle, it still covers all of the shape. */
export function pictureFill(paint: Paint, { width, height }: Size): Mark[] {
  const { image, angle = 0, fit } = paint;
  if (image === undefined) return [];
  const turn = (angle * Math.PI) / 180;
  const [across, down] = [Math.abs(Math.cos(turn)), Math.abs(Math.sin(turn))];
  const size = {
    width: tidyPart(width * across + height * down),
    height: tidyPart(width * down + height * across),
  };
  const box = { x: (width - size.width) / 2, y: (height - size.height) / 2, ...size };
  const marks =
    fit === 'tile'
      ? tiles(paint, image, size, { width: width / 2, height: height / 2 })
      : [wholePicture({ image, fit: fit === 'whole' ? undefined : (fit ?? 'cover') }, box)];
  const middle = `${String(tidyPart(width / 2))} ${String(tidyPart(height / 2))}`;
  return angle === 0
    ? marks
    : [mark('g', { transform: `rotate(${String(angle)} ${middle})` }, marks)];
}
