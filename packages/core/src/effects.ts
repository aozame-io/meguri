/** Effects of a shape besides its one usual shadow: more shadows, shadows inside of it, and a blur; and how its colors mix with those below. */
import { shownOf, type Hideable } from './layered';
import { MOST_SHADE, SHADE, shadeReach, soundShade, type Shade } from './shade';

export const EFFECT_KINDS = ['shadow', 'inner', 'blur', 'backdrop', 'glass', 'texture'] as const;
export type EffectKind = (typeof EFFECT_KINDS)[number];
export type Effect = Shade &
  Hideable & {
    /**
     * A `blur` is for all of the shape, with its text, and a `backdrop` for what lies behind it. `glass` bends that too,
     * and is lit at its edges. A `texture` makes the edge of the shape uneven, as far as its `blur` says.
     */
    readonly as: EffectKind;
    /** How much larger than the shape a shadow is on each side; one inside gets as much thicker. Less than 0, smaller. For a `texture`, how large its grains are. */
    readonly spread: number;
    /** The blur at the other end of the shape. Left out, it is the same everywhere. */
    readonly until?: number | undefined;
    /** Where that end lies, or where light falls on glass from, as in CSS: 0 is up, 90 to the right. */
    readonly angle?: number | undefined;
    /** How much glass bends what is behind it, from 0 to 1, and how far from its edge. */
    readonly bend?: number | undefined;
    readonly depth?: number | undefined;
  };
/** The numbers that each kind has, in the order of a file. */
export const EFFECT_PARTS = {
  shadow: ['opacity', 'x', 'y', 'blur', 'spread'],
  inner: ['opacity', 'x', 'y', 'blur', 'spread'],
  blur: ['blur', 'until', 'angle'],
  backdrop: ['blur', 'until', 'angle'],
  glass: ['blur', 'bend', 'depth', 'angle', 'opacity'],
  texture: ['blur', 'spread'],
} as const satisfies Record<EffectKind, readonly (keyof Effect)[]>;
/** Whether it has a color. */
export const hasColor = (as: EffectKind): boolean => as === 'shadow' || as === 'inner';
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
  backdrop: { ...SHADE, as: 'backdrop', x: 0, y: 0, blur: 16, spread: 0 },
  glass: {
    ...SHADE,
    as: 'glass',
    opacity: 0.6,
    x: 0,
    y: 0,
    blur: 4,
    spread: 0,
    bend: 0.5,
    depth: 20,
    angle: 315,
  },
  texture: { ...SHADE, as: 'texture', x: 0, y: 0, blur: 3, spread: 2 },
};
export const MOST_EFFECTS = 8;

const within = (value: number, least: number, most: number): number =>
  Math.min(most, Math.max(least, value));
function soundEffect(effect: Effect): Effect {
  const { as, off } = effect;
  const { until, angle = 180, bend = 0, depth = 0 } = effect;
  const all = {
    ...soundShade(effect),
    spread: within(effect.spread, as === 'texture' ? 0.5 : -MOST_SHADE, MOST_SHADE),
    until: until === undefined ? undefined : within(until, 0, MOST_SHADE),
    // Without another end, there is no way to it
    angle: until === undefined && as !== 'glass' ? undefined : ((angle % 360) + 360) % 360,
    bend: within(bend, 0, 1),
    depth: within(depth, 0, MOST_SHADE),
  };
  const own = EFFECT_PARTS[as]
    .map((name) => [name, all[name]] as const)
    .filter(([, value]) => value !== undefined);
  return {
    ...EFFECTS[as],
    ...(hasColor(as) ? { color: effect.color } : {}),
    ...Object.fromEntries(own),
    ...(off && { off }),
  };
}
/** Those that can be drawn, or nothing where there are none. */
export function soundEffects(effects: readonly Effect[] = []): readonly Effect[] | undefined {
  const all = effects.slice(0, MOST_EFFECTS).map(soundEffect);
  return all.length === 0 ? undefined : all;
}

type Affected = { readonly effects?: readonly Effect[] | undefined };
/** The uppermost one of that kind that is seen. */
export const effectOf = ({ effects }: Affected, as: EffectKind): Effect | undefined =>
  shownOf(effects)?.find((effect) => effect.as === as);
export const strongest = ({ blur, until = 0 }: Pick<Effect, 'blur' | 'until'>): number =>
  Math.max(blur, until);
/** How much all of the shape is blurred, where that is the most. */
export const blurOf = (look: Affected): number => {
  const effect = effectOf(look, 'blur');
  return effect === undefined ? 0 : strongest(effect);
};
/** How far all of its shadows reach beyond the shape, and what is blurred. */
export const castReach = (look: Affected & Parameters<typeof shadeReach>[0]): number => {
  const shadows = (shownOf(look.effects) ?? [])
    .filter(({ as }) => as === 'shadow')
    .map(
      ({ x, y, blur, spread }) =>
        Math.max(Math.abs(x), Math.abs(y)) + blur * 1.5 + Math.max(0, spread),
    );
  const rough = effectOf(look, 'texture')?.blur ?? 0;
  return Math.max(shadeReach(look), rough, ...shadows) + blurOf(look) * 1.5;
};
