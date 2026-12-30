/** The shadows, the blur and the mixing of a shape in the words of CSS. */
import { tidy } from '../canvas/marks';
import { blurOf, effectOf, strongest } from '../effects';
import { lightsOf } from '../glass';
import { shownOf } from '../layered';
import type { Look } from '../model';
import { SHADE, type Shade } from '../shade';
import { toneRule, type Tone } from '../tone';

const px = (value: number): string => (tidy(value) === 0 ? '0' : `${String(tidy(value))}px`);
type Cast = Shade & { readonly as?: string; readonly spread?: number };
function castRule({ color, opacity, x, y, blur, spread = 0, as }: Cast): string {
  const percent = `${String(tidy(opacity * 100))}%`;
  const parts = /^#(?<r>[\da-f]{2})(?<g>[\da-f]{2})(?<b>[\da-f]{2})$/iu.exec(color)?.slice(1);
  const seen =
    parts === undefined
      ? `color-mix(in srgb, ${color} ${percent}, transparent)`
      : `rgb(${parts.map((part) => Number.parseInt(part, 16)).join(' ')} / ${percent})`;
  return [
    ...(as === 'inner' ? ['inset'] : []),
    px(x),
    px(y),
    px(blur),
    ...(spread === 0 ? [] : [px(spread)]),
    seen,
  ].join(' ');
}

/** `casts`: whether it has a form for more shadows than the usual one. */
export function effectRules(
  look: Look,
  casts: boolean,
  tone: Tone = {},
): (readonly [name: string, value: string | undefined])[] {
  const { shadow, shade = SHADE, mix } = look;
  const all = [
    ...(casts
      ? (shownOf(look.effects) ?? []).filter(({ as }) => as === 'shadow' || as === 'inner')
      : []),
    ...(shadow ? [shade] : []),
  ];
  const blur = blurOf(look);
  const behind = casts ? (effectOf(look, 'glass') ?? effectOf(look, 'backdrop')) : undefined;
  const lights = behind?.as === 'glass' ? lightsOf(behind) : [];
  const filter = [toneRule(tone), blur === 0 ? undefined : `blur(${px(blur / 2)})`].filter(
    (word) => word !== undefined,
  );
  return [
    [
      'box-shadow',
      all.length + lights.length === 0 ? undefined : [...lights, ...all].map(castRule).join(', '),
    ],
    ['filter', filter.length === 0 ? undefined : filter.join(' ')],
    ['backdrop-filter', behind === undefined ? undefined : `blur(${px(strongest(behind) / 2)})`],
    ['mix-blend-mode', mix],
  ];
}
