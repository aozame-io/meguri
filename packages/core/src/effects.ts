/** Effects of a shape besides its one usual shadow: more shadows, shadows inside of it, and a blur; and how its colors mix with those below. */
import { shownOf, type Hideable } from './layered';
import { MOST_SHADE, SHADE, shadeReach, soundShade, type Shade } from './shade';

export const EFFECT_KINDS = ['shadow', 'inner', 'blur'] as const;
export type EffectKind = (typeof EFFECT_KINDS)[number];
export type Effect = Shade &
  Hideable & {
    /** A `blur` only has a `blur`: all of the shape is blurred by it, with its text. */
    readonly as: EffectKind;
    /** How much larger than the shape a shadow is on each side; one inside gets as much thicker. Less than 0, smaller. */
    readonly spread: number;
  };
/** As in CSS, in the order of the program that paints with the graphics card. The first is the usual one. */
export const MIXES = [
  'normal',
  'multiply',
  'screen',
  'overlay',
  'darken',
  'lighten',
  'color-dodge',
  'color-burn',
  'hard-light',
  'soft-light',
  'difference',
  'exclusion',
  'hue',
  'saturation',
  'color',
  'luminosity',
] as const;
export type Mix = (typeof MIXES)[number];

/** What a new one looks like. */
export const EFFECTS: Readonly<Record<EffectKind, Effect>> = {
  shadow: { ...SHADE, as: 'shadow', x: 0, y: 4, blur: 12, spread: 0 },
  inner: { ...SHADE, as: 'inner', x: 0, y: 2, blur: 6, spread: 0 },
  blur: { ...SHADE, as: 'blur', x: 0, y: 0, blur: 8, spread: 0 },
};
export const MOST_EFFECTS = 8;

const soundEffect = ({ as, spread, off, ...shade }: Effect): Effect =>
  as === 'blur'
    ? { ...EFFECTS.blur, blur: soundShade(shade).blur, ...(off && { off }) }
    : {
        ...soundShade(shade),
        as,
        ...(off && { off }),
        spread: Math.min(MOST_SHADE, Math.max(-MOST_SHADE, spread)),
      };
/** Those that can be drawn, or nothing where there are none. */
export function soundEffects(effects: readonly Effect[] = []): readonly Effect[] | undefined {
  const all = effects.slice(0, MOST_EFFECTS).map(soundEffect);
  return all.length === 0 ? undefined : all;
}

type Affected = { readonly effects?: readonly Effect[] | undefined };
/** How much all of the shape is blurred. */
export const blurOf = ({ effects }: Affected): number =>
  (shownOf(effects) ?? []).reduce(
    (sum, { as, blur }) => (as === 'blur' ? Math.max(sum, blur) : sum),
    0,
  );
/** How far all of its shadows reach beyond the shape, and what is blurred. */
export const castReach = (look: Affected & Parameters<typeof shadeReach>[0]): number => {
  const shadows = (shownOf(look.effects) ?? [])
    .filter(({ as }) => as === 'shadow')
    .map(
      ({ x, y, blur, spread }) =>
        Math.max(Math.abs(x), Math.abs(y)) + blur * 1.5 + Math.max(0, spread),
    );
  return Math.max(shadeReach(look), ...shadows) + blurOf(look) * 1.5;
};
