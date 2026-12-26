/** How a picture lies in its shape, in the style of a cell and in the form of our own. */
import { tidy } from '../canvas/marks';
import { ACROSS, DOWN, soundCrop, type Pictured, type Small } from '../picture';
import { soundTone, TONE_WAYS, type Tone } from '../tone';
import { filmIn, filmOf } from './films';
import { flag, numberOf, oneOf as oneIn, type Find } from './find';
import { NAME } from './style';
import { maybe, number, oneOf, partsOf, sides, type Read } from './values';

type Lying = Pick<Pictured, 'fit' | 'crop' | 'small' | 'tone'>;
type Placed = Lying & Pick<Pictured, 'film'>;
/** Of our own: diagrams.net shows all of a picture, or stretches it. */
const FIT = 'meguriFit';
/** Of our own too: `light 0.2 contrast -0.1`. */
const TONE = 'meguriTone';
function toneOf(found: string | undefined): Tone | undefined {
  const words = found?.trim().split(/\s+/u) ?? [];
  return soundTone(
    Object.fromEntries(
      TONE_WAYS.map((way) => {
        const at = words.indexOf(way);
        return [way, at === -1 ? 0 : Number(words[at + 1])];
      }),
    ),
  );
}
const toneIn = (tone: Tone): string =>
  TONE_WAYS.flatMap((way) => (tone[way] === undefined ? [] : [`${way} ${String(tone[way])}`])).join(
    ' ',
  );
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
/** Of our own: a small picture in a shape that diagrams.net does not have one in. */
const SMALL = 'meguriSmall';
const LABEL = 'label';
function smallOf(find: Find): Pick<Lying, 'small'> {
  if ((find('shape') ?? find(NAME)) !== LABEL && !flag(find(SMALL))) return {};
  const long = (name: string): number => Math.min(10_000, Math.max(1, numberOf(find(name), 24)));
  const small = {
    width: long('imageWidth'),
    height: long('imageHeight'),
    align: oneIn(find('imageAlign'), ACROSS, 'left'),
    valign: oneIn(find('imageVerticalAlign'), DOWN, 'middle'),
  };
  return { small };
}
export const lyingOf = (find: Find): Placed => ({
  film: filmOf(find),
  fit: find(FIT) === 'cover' ? 'cover' : find('imageAspect') === '0' ? 'stretch' : undefined,
  crop: cropOf(find('clipPath')),
  tone: toneOf(find(TONE)),
  ...smallOf(find),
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
const smallIn = (small: Small, shape: string): Record<string, string | undefined> => ({
  ...(shape === 'rectangle' ? { shape: LABEL } : { [SMALL]: '1' }),
  imageWidth: String(small.width),
  imageHeight: String(small.height),
  imageAlign: small.align,
  imageVerticalAlign: small.valign,
});
/** `shape` is the name of the form that the picture is in. */
export const lyingIn = (
  { fit, crop, small, film, tone }: Placed,
  shape: string,
): Record<string, string | undefined> => ({
  ...filmIn(film),
  [FIT]: fit === 'cover' ? fit : undefined,
  imageAspect: fit === 'stretch' ? '0' : undefined,
  clipPath:
    crop && `inset(${[crop.top, crop.right, crop.bottom, crop.left].map(percent).join(' ')})`,
  [TONE]: tone && toneIn(tone),
  ...(small && smallIn(small, shape)),
});

const readSmall: Read<Small> = (value, at) => {
  const { need } = partsOf(value, at);
  return {
    width: need('width', number),
    height: need('height', number),
    align: need('align', oneOf(...ACROSS)),
    valign: need('valign', oneOf(...DOWN)),
  };
};
const readTone: Read<Tone | undefined> = (value, at) => {
  const { get } = partsOf(value, at);
  return soundTone(Object.fromEntries(TONE_WAYS.map((way) => [way, get(way, number, 0)])));
};
export const readLying: Read<Lying> = (value, at) => {
  const { get } = partsOf(value, at);
  const crop = get('crop', maybe(sides), undefined);
  return {
    fit: get('fit', oneOf('cover', 'stretch'), undefined),
    crop: crop && soundCrop(crop),
    small: get('small', readSmall, undefined),
    tone: get('tone', readTone, undefined),
  };
};
