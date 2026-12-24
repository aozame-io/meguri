/** How a picture lies in its shape, in the style of a cell and in the form of our own. */
import { tidy } from '../canvas/marks';
import { soundCrop, type Pictured } from '../picture';
import type { Find } from './find';
import { maybe, oneOf, partsOf, sides, type Read } from './values';

type Lying = Pick<Pictured, 'fit' | 'crop'>;
/** Of our own: diagrams.net shows all of a picture, or stretches it. */
const FIT = 'meguriFit';
const INSET = /^inset\((?<sides>[^)]*?)(?:\s+round\s[^)]*)?\)$/u;

/** Like the `inset()` of CSS: one to four parts in percent. Its round corners are not drawn. Other ways to cut are left as they are. */
function cropOf(found: string | undefined): Lying['crop'] {
  const parts =
    INSET.exec(found?.trim() ?? '')
      ?.groups?.['sides']?.trim()
      .split(/\s+/u) ?? [];
  if (parts.length > 4 || !parts.every((part) => /^\d+(?:\.\d+)?%?$/u.test(part))) return undefined;
  const [top, right = top, bottom = top, left = right] = parts.map(
    (part) => Number.parseFloat(part) / 100,
  );
  if (top === undefined || right === undefined || bottom === undefined || left === undefined)
    return undefined;
  return soundCrop({ top, right, bottom, left });
}
export const lyingOf = (find: Find): Lying => ({
  fit: find(FIT) === 'cover' ? 'cover' : find('imageAspect') === '0' ? 'stretch' : undefined,
  crop: cropOf(find('clipPath')),
});
/** A picture has its background and its border under names of their own, and nothing is drawn for the usual ones. */
const FRAME: Readonly<Record<string, string>> = {
  fillColor: 'imageBackground',
  strokeColor: 'imageBorder',
};
export const inPicture =
  (find: Find): Find =>
  (key) => {
    const name = FRAME[key];
    return name === undefined ? find(key) : (find(name) ?? 'none');
  };
export const asPicture = (
  entries: Readonly<Record<string, string | undefined>>,
): Record<string, string | undefined> =>
  Object.fromEntries(
    Object.entries(entries).map(([key, value]) => {
      const name = FRAME[key];
      return name === undefined ? [key, value] : [name, value === 'none' ? undefined : value];
    }),
  );
const percent = (part: number): string => `${String(tidy(part * 100))}%`;
export const lyingIn = ({ fit, crop }: Lying): Record<string, string | undefined> => ({
  [FIT]: fit === 'cover' ? fit : undefined,
  imageAspect: fit === 'stretch' ? '0' : undefined,
  clipPath:
    crop && `inset(${[crop.top, crop.right, crop.bottom, crop.left].map(percent).join(' ')})`,
});

export const readLying: Read<Lying> = (value, at) => {
  const { get } = partsOf(value, at);
  const crop = get('crop', maybe(sides), undefined);
  return { fit: get('fit', oneOf('cover', 'stretch'), undefined), crop: crop && soundCrop(crop) };
};
