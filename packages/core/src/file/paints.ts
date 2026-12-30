/**
 * The paints over a fill in a file. A style has a word of our own for them, with `|` between two paints:
 * `meguriPaints=linear a90 0:#ff0000 1:#0000ff:0.5|dots g12 s3 o0.4 0:#000000`.
 */
import { tidy } from '../canvas/marks';
import { PAINT_KINDS, soundPaints, type Paint, type Stop } from '../paint';
import { colorOf } from './color';
import type { Find } from './find';
import { OFF, readHidden, withoutOff } from './hidden';
import { color, list, number, oneOf, partsOf, type Read } from './values';

const PAINTS = 'meguriPaints';
const LETTERS = {
  angle: 'a',
  gap: 'g',
  size: 's',
  opacity: 'o',
  across: 'x',
  down: 'y',
  reach: 'r',
} as const;
const PARTS = ['angle', 'gap', 'size', 'opacity', 'across', 'down', 'reach'] as const;

function stopOf(word: string): Stop[] {
  const [at = '', said, opacity] = word.split(':');
  const found = colorOf(said?.replaceAll('_', ' '));
  if (found === undefined || at === '' || !Number.isFinite(Number(at))) return [];
  return [
    { at: Number(at), color: found, opacity: opacity === undefined ? undefined : Number(opacity) },
  ];
}
export function paintsOf(find: Find): { paints?: readonly Paint[] } {
  const paints = soundPaints(
    (find(PAINTS) ?? '').split('|').flatMap((one) => {
      const [name, ...all] = one.trim().split(/\s+/u);
      const { words, hidden } = withoutOff(all);
      const as = PAINT_KINDS.find((kind) => kind === name);
      if (as === undefined) return [];
      const said = PARTS.flatMap((part) => {
        const word = words.find((other) => other.startsWith(LETTERS[part]));
        const value = Number(word?.slice(1));
        return Number.isFinite(value) ? [[part, value] as const] : [];
      });
      return [{ as, stops: words.flatMap(stopOf), ...Object.fromEntries(said), ...hidden }];
    }),
  );
  return paints === undefined ? {} : { paints };
}
export const paintsIn = (
  paints: readonly Paint[] | undefined,
): Record<string, string | undefined> => ({
  [PAINTS]: paints
    ?.map((paint) =>
      [
        paint.as,
        ...(paint.off ? [OFF] : []),
        ...PARTS.flatMap((part) =>
          paint[part] === undefined ? [] : `${LETTERS[part]}${String(tidy(paint[part]))}`,
        ),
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
export const readPaint: Read<Paint> = (value, at) => {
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
  };
};
