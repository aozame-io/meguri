/** How light and how colorful a picture is shown. The picture itself stays as it is. */
export const TONE_WAYS = ['light', 'contrast', 'color', 'warm'] as const;
export type ToneWay = (typeof TONE_WAYS)[number];
/** From -1 to 1. Left out, as in the picture. */
export type Tone = Readonly<Partial<Record<ToneWay, number>>>;

/** Without what changes nothing, and none where nothing is left. */
export function soundTone(tone: Tone): Tone | undefined {
  const ways = TONE_WAYS.flatMap((way) => {
    const value = Math.round(Math.min(1, Math.max(-1, tone[way] ?? 0)) * 1000) / 1000;
    return value === 0 || Number.isNaN(value) ? [] : [[way, value] as const];
  });
  return ways.length === 0 ? undefined : Object.fromEntries(ways);
}

/** What each way does by itself: how many times as light, as far from gray, as colorful, and as red and as blue. */
export const timesOf = ({ light = 0, contrast = 0, color = 0, warm = 0 }: Tone) => ({
  light: 2 ** light,
  contrast: 1 + contrast,
  color: 1 + color,
  red: 1 + warm / 4,
  blue: 1 - warm / 4,
});

/** How light the eye takes red, green and blue, as `saturate()` of CSS has it. */
const [RED, GREEN, BLUE] = [0.213, 0.715, 0.072];
/** The matrix for `feColorMatrix`: four rows with what is taken of red, green, blue and opacity, and what is added. */
export function matrixFor(tone: Tone): number[] {
  const { light, contrast, color, red, blue } = timesOf(tone);
  const added = (1 - contrast) / 2;
  const row = (to: number): number[] => [
    ...[RED * red, GREEN, BLUE * blue].map((share, from) => {
      const own = to === from ? ([red, 1, blue][from] ?? 0) : 0;
      return (share * (1 - color) + own * color) * light * contrast;
    }),
    0,
    added,
  ];
  return [...row(0), ...row(1), ...row(2), 0, 0, 0, 1, 0].map(
    (value) => Math.round(value * 1e4) / 1e4 + 0,
  );
}

/** Does to dots, as red, green, blue and opacity from 0 to 255, what the browser does with that matrix. */
export function toned(dots: Uint8ClampedArray, matrix: readonly number[]): void {
  const [a = 1, b = 0, c = 0, , d = 0, e = 0, f = 1, g = 0, , h = 0, i = 0, j = 0, k = 1, , l = 0] =
    matrix;
  // oxlint-disable-next-line no-restricted-syntax -- runs over every dot of a picture
  for (let at = 0; at < dots.length; at += 4) {
    const [red = 0, green = 0, blue = 0] = [dots[at], dots[at + 1], dots[at + 2]];
    dots[at] = a * red + b * green + c * blue + d * 255;
    dots[at + 1] = e * red + f * green + g * blue + h * 255;
    dots[at + 2] = i * red + j * green + k * blue + l * 255;
  }
}

/** The same in CSS, which has no word for warm colors. */
export function toneRule(tone: Tone): string | undefined {
  const { light, contrast, color } = timesOf(tone);
  const words = Object.entries({ brightness: light, contrast, saturate: color }).flatMap(
    ([name, times]) => (times === 1 ? [] : [`${name}(${String(Math.round(times * 1000) / 1000)})`]),
  );
  return words.length === 0 ? undefined : words.join(' ');
}
