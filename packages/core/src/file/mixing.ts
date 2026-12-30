/**
 * The effects of a shape in a file. A style has words of our own for them, with `|` between two effects:
 * `meguriEffects=shadow #000000 0.25 0 4 12 0|blur 8` (color, opacity, right, down, blur and spread) and `meguriMix=multiply`.
 */
import { tidy } from '../canvas/marks';
import {
  EFFECT_KINDS,
  EFFECTS,
  MIXES,
  soundEffects,
  type Effect,
  type EffectKind,
  type Mix,
} from '../effects';
import type { Hideable } from '../layered';
import type { Look } from '../look';
import { colorOf } from './color';
import type { Find } from './find';
import { OFF, readHidden, withoutOff } from './hidden';
import { readShade } from './shades';
import { list, number, oneOf, partsOf, type Read } from './values';

type Said = Pick<Look, 'effects' | 'mix'>;

/** Nothing where one of the numbers is none. */
function effectWith(
  as: EffectKind,
  color: string,
  words: Record<string, string | undefined>,
  hidden: Hideable,
): Effect[] {
  const numbers = Object.entries(words).map(([name, word]) => [name, Number(word ?? 0)] as const);
  return numbers.every(([, value]) => Number.isFinite(value))
    ? [{ ...EFFECTS[as], color, ...Object.fromEntries(numbers), ...hidden }]
    : [];
}
function effectOf(said: string): Effect[] {
  const [name, ...all] = said.trim().split(/\s+/u);
  const { words, hidden } = withoutOff(all);
  const as = EFFECT_KINDS.find((kind) => kind === name);
  if (as === undefined) return [];
  if (as === 'blur') return effectWith(as, EFFECTS.blur.color, { blur: words[0] }, hidden);
  const [first, opacity, x, y, blur, spread] = words;
  const color = colorOf(first?.replaceAll('_', ' '));
  return color === undefined ? [] : effectWith(as, color, { opacity, x, y, blur, spread }, hidden);
}
export function effectsOf(find: Find): Said {
  const effects = soundEffects((find('meguriEffects') ?? '').split('|').flatMap(effectOf));
  const mix = MIXES.find((one) => one === find('meguriMix'));
  return {
    ...(effects === undefined ? {} : { effects }),
    ...(mix === undefined || mix === 'normal' ? {} : { mix }),
  };
}
export const effectsIn = ({ effects, mix }: Said): Record<string, string | undefined> => ({
  meguriEffects: effects
    ?.map(({ as, off, color, opacity, x, y, blur, spread }) =>
      [
        as,
        ...(off ? [OFF] : []),
        ...(as === 'blur'
          ? [blur]
          : [color.replaceAll(/\s+/gu, '_'), opacity, x, y, blur, spread]
        ).map((one) => (typeof one === 'number' ? String(tidy(one)) : one)),
      ].join(' '),
    )
    .join('|'),
  meguriMix: mix,
});

const readOne: Read<Effect> = (value, at) => {
  const { need, get } = partsOf(value, at);
  const as = need('as', oneOf(...EFFECT_KINDS));
  return {
    ...readShade(value, at),
    as,
    spread: get('spread', number, 0),
    ...readHidden(value, at),
  };
};
export function readEffects(value: unknown, at: string): Said {
  const { get } = partsOf(value, at);
  const effects = soundEffects(get('effects', list(readOne), []));
  const mix = get<Mix>('mix', oneOf(...MIXES), 'normal');
  return {
    ...(effects === undefined ? {} : { effects }),
    ...(mix === 'normal' ? {} : { mix }),
  };
}
