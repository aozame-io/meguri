/** How the speed of a motion goes, from its beginning to its end. */
import { tidy } from './canvas/marks';

/** `spring` goes a little too far, and comes back. Left out, it is `out`: slower at the end. */
export const NAMED_EASES = ['out', 'in', 'both', 'even', 'spring'] as const;
export type NamedEase = (typeof NAMED_EASES)[number];
/** A curve of one's own, by its two points as `cubic-bezier()` of CSS has them: `curve_0.3_0_0.2_1`. */
export type CurveEase = `curve_${string}`;
/** A spring, by how much it goes to and fro, from 0 to 1: `bounce_0.5`. */
export type BounceEase = `bounce_${string}`;
export type Ease = NamedEase | CurveEase | BounceEase;

export type Curve = readonly [x1: number, y1: number, x2: number, y2: number];
const CURVES: Readonly<Record<NamedEase, Curve>> = {
  out: [0, 0, 0.58, 1],
  in: [0.42, 0, 1, 1],
  both: [0.42, 0, 0.58, 1],
  even: [0, 0, 1, 1],
  spring: [0.34, 1.56, 0.64, 1],
};
const WORDS: Readonly<Partial<Record<Ease, string>>> = {
  out: 'ease-out',
  in: 'ease-in',
  both: 'ease-in-out',
  even: 'linear',
};

const within = (value: number, least: number, most: number): number =>
  Math.min(most, Math.max(least, tidy(value)));
/** How far a curve may go beyond its beginning and its end. */
export const CURVE_REACH = [-2, 3] as const;
export const curveEase = ([x1 = 0, y1 = 0, x2 = 1, y2 = 1]: readonly number[]): CurveEase => {
  const [least, most] = CURVE_REACH;
  const parts = [
    within(x1, 0, 1),
    within(y1, least, most),
    within(x2, 0, 1),
    within(y2, least, most),
  ];
  return `curve_${parts.join('_')}`;
};
export const bounceEase = (bounce: number): BounceEase => `bounce_${String(within(bounce, 0, 1))}`;

/** What a file says of it, as it can be; nothing for what is none. */
export function easeOf(text: string | undefined): Ease | undefined {
  const named = NAMED_EASES.find((one) => one === text);
  if (named !== undefined) return named;
  const [kind, ...parts] = text?.split('_') ?? [];
  const numbers = parts.map((part) => (part.trim() === '' ? Number.NaN : Number(part)));
  if (!numbers.every(Number.isFinite)) return undefined;
  const [a, b, c, d, ...more] = numbers;
  if (a === undefined) return undefined;
  if (kind === 'bounce') return b === undefined ? bounceEase(a) : undefined;
  return kind !== 'curve' ||
    b === undefined ||
    c === undefined ||
    d === undefined ||
    more.length > 0
    ? undefined
    : curveEase([a, b, c, d]);
}
/** The points of its curve; nothing for a spring. */
export function curveOf(ease: Ease): Curve | undefined {
  const named = NAMED_EASES.find((one) => one === ease);
  if (named !== undefined) return CURVES[named];
  const [kind, ...parts] = ease.split('_');
  const [x1 = 0, y1 = 0, x2 = 1, y2 = 1] = parts.map(Number);
  return kind === 'curve' ? [x1, y1, x2, y2] : undefined;
}
export const bounceOf = (ease: Ease): number | undefined =>
  ease.startsWith('bounce_') ? Number(ease.slice('bounce_'.length)) : undefined;

const along = (a: number, b: number, t: number): number =>
  3 * a * t * (1 - t) ** 2 + 3 * b * t ** 2 * (1 - t) + t ** 3;
function onCurve([x1, y1, x2, y2]: Curve, share: number): number {
  let [low, high] = [0, 1];
  // oxlint-disable-next-line no-restricted-syntax -- halves the way until the time on the curve is found
  for (let i = 0; i < 24; i += 1) {
    const middle = (low + high) / 2;
    if (along(x1, x2, middle) < share) low = middle;
    else high = middle;
  }
  return along(y1, y2, (low + high) / 2);
}

/** How fast a spring comes to rest: at the end of its time less than 1 of 100 is left. */
const REST = 7;
/** A mass on a spring that is let go. Without a bounce, it only gets slower. */
function swinging(bounce: number, share: number): number {
  const damping = 1 - 0.9 * bounce ** 0.7;
  const rest = Math.exp(-REST * share);
  if (damping > 0.999) return 1 - rest * (1 + REST * share);
  const turns = (REST * Math.sqrt(1 - damping ** 2)) / damping;
  return 1 - rest * (Math.cos(turns * share) + (REST / turns) * Math.sin(turns * share));
}

/** How far it is after a part of the time: 0 at the beginning and 1 at the end. */
export function eased(ease: Ease, share: number): number {
  if (ease === 'even' || share <= 0 || share >= 1) return Math.min(1, Math.max(0, share));
  const bounce = bounceOf(ease);
  if (bounce !== undefined) return swinging(bounce, share) / swinging(bounce, 1);
  return onCurve(curveOf(ease) ?? CURVES.out, share);
}

/** So many points show each swing of the wildest spring. */
const POINTS = 48;
/** In the words of CSS. */
export function easeRule(ease: Ease): string {
  const word = WORDS[ease];
  if (word !== undefined) return word;
  const curve = curveOf(ease);
  if (curve !== undefined) return `cubic-bezier(${curve.join(', ')})`;
  const all = Array.from({ length: POINTS + 1 }, (_, i) =>
    String(Math.round(eased(ease, i / POINTS) * 1000) / 1000),
  );
  return `linear(${all.join(', ')})`;
}
