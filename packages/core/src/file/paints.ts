/**
 * The paints over a fill in a file. A style has a word of our own for them, with `|` between two paints:
 * `meguriPaints=linear a90 0:#ff0000 1:#0000ff:0.5|dots g12 s3 o0.4 0:#000000`.
 */
import { safeParse } from 'valibot';

import { ThingId } from '../brands';
import { tidy } from '../canvas/marks';
import {
  PAINT_FITS,
  PAINT_KINDS,
  soundPaints,
  TILE_OFFSETS,
  type Paint,
  type Stop,
} from '../paint';
import { isPicture } from '../picture';
import { colorOf } from './color';
import { heard, type Find } from './find';
import { OFF, readHidden, withoutOff } from './hidden';
import { color, list, number, oneOf, partsOf, thingId, type Read } from './values';

/** For the paints over the fill, and for those over the line. */
export type PaintsKey = 'meguriPaints' | 'meguriLinePaints';
const LETTERS = {
  angle: 'a',
  gap: 'g',
  size: 's',
  opacity: 'o',
  across: 'x',
  down: 'y',
  reach: 'r',
  wide: 'w',
  high: 'h',
  scale: 'z',
  gapDown: 'd',
} as const;
const PARTS = [
  'angle',
  'gap',
  'size',
  'opacity',
  'across',
  'down',
  'reach',
  'wide',
  'high',
  'scale',
  'gapDown',
] as const;

function stopOf(word: string): Stop[] {
  const [at = '', said, opacity] = word.split(':');
  const found = colorOf(said?.replaceAll('_', ' '));
  if (found === undefined || at === '' || !Number.isFinite(Number(at))) return [];
  return [
    { at: Number(at), color: found, opacity: opacity === undefined ? undefined : Number(opacity) },
  ];
}
/** `ftile` and `idata%3Aimage…`, with all signs that end something in a style told by their numbers. */
function pictureIn(words: readonly string[]): Pick<Paint, 'fit' | 'image'> {
  const image = heard(words.find((word) => word.startsWith('i'))?.slice(1));
  return {
    fit: PAINT_FITS.find((fit) => words.includes(`f${fit}`)),
    image: image !== undefined && isPicture(image) ? image : undefined,
  };
}
/** `tstar` and `urows`: which thing is the pattern, and which of them stand further. */
function sourceIn(words: readonly string[]): Pick<Paint, 'from' | 'offset'> {
  const from = safeParse(ThingId, heard(words.find((word) => word.startsWith('t'))?.slice(1)));
  return {
    from: from.success ? from.output : undefined,
    offset: TILE_OFFSETS.find((offset) => words.includes(`u${offset}`)),
  };
}
export function paintsOf(find: Find, key: PaintsKey): { paints?: readonly Paint[] } {
  const paints = soundPaints(
    (find(key) ?? '').split('|').flatMap((one) => {
      const [name, ...all] = one.trim().split(/\s+/u);
      const { words, hidden } = withoutOff(all);
      const as = PAINT_KINDS.find((kind) => kind === name);
      if (as === undefined) return [];
      const said = PARTS.flatMap((part) => {
        const word = words.find((other) => other.startsWith(LETTERS[part]));
        const value = Number(word?.slice(1));
        return Number.isFinite(value) ? [[part, value] as const] : [];
      });
      return [
        {
          as,
          stops: words.flatMap(stopOf),
          ...Object.fromEntries(said),
          ...pictureIn(words),
          ...sourceIn(words),
          ...hidden,
        },
      ];
    }),
  );
  return paints === undefined ? {} : { paints };
}
export const paintsIn = (
  paints: readonly Paint[] | undefined,
  key: PaintsKey,
): Record<string, string | undefined> => ({
  [key]: paints
    ?.map((paint) =>
      [
        paint.as,
        ...(paint.off ? [OFF] : []),
        ...PARTS.flatMap((part) =>
          paint[part] === undefined ? [] : `${LETTERS[part]}${String(tidy(paint[part]))}`,
        ),
        ...(paint.fit === undefined ? [] : [`f${paint.fit}`]),
        ...(paint.image === undefined ? [] : [`i${encodeURIComponent(paint.image)}`]),
        ...(paint.from === undefined ? [] : [`t${encodeURIComponent(paint.from)}`]),
        ...(paint.offset === undefined ? [] : [`u${paint.offset}`]),
        ...paint.stops.map(({ at, color: one, opacity }) =>
          [
            String(tidy(at)),
            one.replaceAll(/\s+/gu, '_'),
            ...(opacity === undefined ? [] : [String(tidy(opacity))]),
          ].join(':'),
        ),
      ].join(' '),
    )
    .join('|'),
});

const readStop: Read<Stop> = (value, at) => {
  const { need, get } = partsOf(value, at);
  return {
    at: get('at', number, 0),
    color: need('color', color),
    opacity: get<number | undefined>('opacity', number, undefined),
  };
};
export const readPaint =
  (image: Read<string | undefined>): Read<Paint> =>
  (value, at) => {
    const { need, get } = partsOf(value, at);
    const maybe = (name: string) => get<number | undefined>(name, number, undefined);
    return {
      as: need('as', oneOf(...PAINT_KINDS)),
      ...readHidden(value, at),
      stops: need('stops', list(readStop)),
      angle: maybe('angle'),
      gap: maybe('gap'),
      size: maybe('size'),
      opacity: maybe('opacity'),
      across: maybe('across'),
      down: maybe('down'),
      reach: maybe('reach'),
      image: get('image', image, undefined),
      wide: maybe('wide'),
      high: maybe('high'),
      fit: get('fit', oneOf(...PAINT_FITS), undefined),
      scale: maybe('scale'),
      from: get('from', thingId, undefined),
      gapDown: maybe('gapDown'),
      offset: get('offset', oneOf(...TILE_OFFSETS), undefined),
    };
  };
