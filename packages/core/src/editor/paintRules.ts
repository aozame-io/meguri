/** The paints over a fill as the `background` of CSS. */
import { angleOf, GAP, inOrder, SIZE, type Paint, type PaintKind, type Stop } from '../paint';

const number = (value: number): string => String(Math.round(value * 100) / 100);
const px = (value: number): string => `${number(value)}px`;
type Tone = (color: string) => string | undefined;

/** With what is seen through it, which CSS says as a part of the color. */
const seen = (color: string, part: number): string =>
  part >= 1 ? color : `color-mix(in srgb, ${color} ${number(part * 100)}%, transparent)`;

/** One paint is several pictures where CSS has none like it. The first of them lies on top. */
function pictures(paint: Paint, tone: Tone): string[] {
  const { opacity = 1, gap = GAP, size = SIZE, across = 0.5, down = 0.5, reach = 1 } = paint;
  const toned = ({ color, opacity: own = 1 }: Stop): string =>
    seen(tone(color) ?? color, own * opacity);
  const stops = inOrder(paint)
    .map((stop) => `${toned(stop)} ${number(stop.at * 100)}%`)
    .join(', ');
  const [first] = paint.stops;
  const color = first === undefined ? 'transparent' : toned(first);
  const angle = angleOf(paint);
  const at = ` at ${number(across * 100)}% ${number(down * 100)}%`;
  const isMiddle = across === 0.5 && down === 0.5;
  const round =
    isMiddle && reach === 1
      ? 'closest-side'
      : `${number(reach * 50)}% ${number(reach * 50)}%${isMiddle ? '' : at}`;
  const rows = (turn: number): string =>
    `repeating-linear-gradient(${number(turn)}deg, ${color} 0 ${px(size)}, transparent 0 ${px(gap)})`;
  const made: Record<PaintKind, () => string[]> = {
    linear: () => [`linear-gradient(${number(angle)}deg, ${stops})`],
    radial: () => [`radial-gradient(${round}, ${stops})`],
    conic: () => [`conic-gradient(from ${number(angle)}deg${isMiddle ? '' : at}, ${stops})`],
    // One that lies elsewhere has no words there
    diamond: () =>
      (isMiddle && reach === 1 ? CORNERS : []).map(
        (corner) =>
          `linear-gradient(to ${corner}, ${halved(paint, toned)}) ${corner} / 50% 50% no-repeat`,
      ),
    lines: () => [rows(angle + 180)],
    grid: () => [rows(angle + 180), rows(angle + 90)],
    dots: () => [
      `radial-gradient(${color} ${px(size / 2)}, transparent 0) 0 0 / ${px(gap)} ${px(gap)}`,
    ],
    checks: () => [
      `repeating-conic-gradient(${color} 0 25%, transparent 0 50%) 0 0 / ${px(2 * gap)} ${px(2 * gap)}`,
    ],
    // It has no word for that
    grain: () => [],
    // As long as its address is, nobody could read the rest. The words say what to put there
    picture: () =>
      paint.image === undefined
        ? []
        : [
            `url("picture.${/^data:image\/(?<kind>\w+)/u.exec(paint.image)?.groups?.['kind'] ?? 'png'}") ${lying(paint)}`,
          ],
    // It has no word for that either
    shape: () => [],
    color: () => [`linear-gradient(${color}, ${color})`],
  };
  return made[paint.as]();
}
/** Where a picture is, and how large. */
function lying({ fit, wide = 100, high = 100, scale = 1 }: Paint): string {
  if (fit === 'tile') return `0 0 / ${px(wide * scale)} ${px(high * scale)}`;
  const size = { whole: 'contain', stretch: '100% 100%', cover: 'cover' }[fit ?? 'cover'];
  return `center / ${size} no-repeat`;
}
const CORNERS = ['top left', 'top right', 'bottom left', 'bottom right'] as const;
/** On the way from the middle to a corner, the last color is there halfway. */
const halved = (paint: Paint, toned: (stop: Stop) => string): string =>
  inOrder(paint)
    .map((stop) => `${toned(stop)} ${number(stop.at * 50)}%`)
    .join(', ');

/** All of them over the fill. Dots and squares that are turned have no words in CSS, and stand straight. */
export const backgroundOf = (
  paints: readonly Paint[],
  fill: string | undefined,
  tone: Tone,
): string | undefined =>
  [
    ...paints.toReversed().flatMap((paint) => pictures(paint, tone)),
    ...(fill === undefined ? [] : [fill]),
  ].join(', ') || undefined;

type Coloured = { readonly paints: readonly Paint[]; readonly color: string | undefined };
/** The paints of a line lie behind it, and those of the fill end where the line begins. */
export function framedBackground(fill: Coloured, line: Coloured, tone: Tone): string {
  const within = ({ paints, color }: Coloured, box: string): string[] =>
    [
      ...paints.toReversed().flatMap((paint) => pictures(paint, tone)),
      ...(color === undefined
        ? []
        : [color.includes('gradient(') ? color : `linear-gradient(${color}, ${color})`]),
    ].map((one) => `${one} ${box}`);
  return [...within(fill, 'padding-box'), ...within(line, 'border-box')].join(', ');
}
