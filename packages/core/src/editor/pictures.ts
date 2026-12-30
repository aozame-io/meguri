/** Pictures from files: they go into the drawing as `data:` addresses, so that it needs nothing beside it. */
import { NO_THING } from '../brands';
import type { Size } from '../canvas/view';
import { newShape } from '../file/fresh';
import { FILM_TYPES } from '../film';
import type { Shape } from '../model';
import { isFilm, isTooLarge, pictureFrom } from './films';

/** What every browser shows. A picture of another type would be missing for some who open the drawing. */
const TYPES: ReadonlySet<string> = new Set([
  'image/png',
  'image/jpeg',
  'image/gif',
  'image/webp',
  'image/avif',
  'image/svg+xml',
]);
export const PICTURES = [...TYPES].join(',');
export const FILMS = FILM_TYPES.join(',');
/** A larger one is made smaller on the page. The picture itself stays as it is. */
const MOST = 400;
/** For an SVG that does not say how large it is. */
const UNKNOWN = 200;

function addressOf(file: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.addEventListener('load', () =>
      resolve(typeof reader.result === 'string' ? reader.result : ''),
    );
    reader.addEventListener('error', () => reject(new Error('the file cannot be read')));
    reader.readAsDataURL(file);
  });
}

function sizeFor({ width, height }: Size): Size {
  const scale = Math.min(1, MOST / Math.max(width, height));
  return { width: Math.round(width * scale), height: Math.round(height * scale) };
}

async function filmShape(file: Blob, page: Document): Promise<Shape | undefined> {
  if (isTooLarge(file)) return undefined;
  try {
    const src = await addressOf(file);
    const { image, ...size } = await pictureFrom(src, page);
    const shape = newShape('image', NO_THING, { x: 0, y: 0, ...sizeFor(size) });
    return { ...shape, image, film: { src } };
  } catch {
    return undefined;
  }
}

export type FoundPicture = Size & { readonly image: string };
/** The picture in a file, and how large it is, or nothing for a file that is none. */
export async function pictureIn(file: Blob, page: Document): Promise<FoundPicture | undefined> {
  if (!TYPES.has(file.type)) return undefined;
  try {
    const image = page.createElement('img');
    image.src = await addressOf(file);
    await image.decode();
    const { naturalWidth, naturalHeight, src } = image;
    return { image: src, width: naturalWidth || UNKNOWN, height: naturalHeight || UNKNOWN };
  } catch {
    return undefined;
  }
}
/** The picture as a shape, or nothing for a file that is none. */
async function pictureOf(file: Blob, page: Document): Promise<Shape | undefined> {
  if (isFilm(file)) return filmShape(file, page);
  const found = await pictureIn(file, page);
  if (found === undefined) return undefined;
  const shape = newShape('image', NO_THING, { x: 0, y: 0, ...sizeFor(found) });
  return { ...shape, image: found.image };
}

/** Each a little below and beside the one before. */
const lying = (shape: Shape, i: number): Shape => {
  const { width, height } = shape.box;
  return { ...shape, box: { x: i * 20, y: i * 20, width, height } };
};

/** The pictures and videos among the files. */
export async function picturesOf(files: readonly Blob[], page: Document): Promise<Shape[]> {
  const found = await Promise.all(files.map((file) => pictureOf(file, page)));
  return found.filter((shape) => shape !== undefined).map(lying);
}
