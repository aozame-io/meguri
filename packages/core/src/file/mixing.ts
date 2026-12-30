/**
 * The effects of a shape in a file. A style has words of our own for them, with `|` between two effects:
 * `meguriEffects=shadow #000000 0.25 0 4 12 0|blur 8` (a color where it has one, and the numbers of `EFFECT_PARTS`) and `meguriMix=multiply`.
 */
import type { Color } from '../brands';
import { tidy } from '../canvas/marks';
import {
  EFFECT_KINDS,
  EFFECT_PARTS,
  EFFECTS,
  hasColor,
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
  color: Color,
  words: readonly string[],
  hidden: Hideable,
): Effect[] {
  // What is not said is as usual
  const numbers = EFFECT_PARTS[as]
    .slice(0, words.length)
    .map((name, i) => [name, Number(words[i])] as const);
  return numbers.every(([, value]) => Number.isFinite(value))
    ? [{ ...EFFECTS[as], color, ...Object.fromEntries(numbers), ...hidden }]
    : [];
}
function effectOf(said: string): Effect[] {
  const [name, ...all] = said.trim().split(/\s+/u);
  const { words, hidden } = withoutOff(all);
  const as = EFFECT_KINDS.find((kind) => kind === name);
  if (as === undefined) return [];
  if (!hasColor(as)) return effectWith(as, EFFECTS[as].color, words, hidden);
  const [first, ...numbers] = words;
  const color = colorOf(first?.replaceAll('_', ' '));
  return color === undefined ? [] : effectWith(as, color, numbers, hidden);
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
    ?.map((effect) =>
      [
        effect.as,
        ...(effect.off ? [OFF] : []),
        ...(hasColor(effect.as) ? [effect.color.replaceAll(/\s+/gu, '_')] : []),
        ...EFFECT_PARTS[effect.as]
          .map((name) => effect[name])
          .filter((value) => value !== undefined)
          .map((value) => String(tidy(value))),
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
    until: get('until', number, undefined),
    angle: get('angle', number, undefined),
    bend: get('bend', number, undefined),
    depth: get('depth', number, undefined),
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
