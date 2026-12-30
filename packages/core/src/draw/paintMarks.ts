/** The paints over the fill of a shape, as marks. What is not a plain gradient is made of forms, so that it is the same everywhere. */
import type { Point } from '../canvas/geometry';
import { mark, tidy, tidyPart, type Mark } from '../canvas/marks';
import type { Size } from '../canvas/view';
import { angleOf, GAP, inOrder, isPattern, SIZE, type Paint, type Stop } from '../paint';
import { covering, longOf, middleOf } from '../paintPlaces';
import { chance } from './chance';
import { pictureFill } from './pictureFill';
import { cutTo } from './pictureMarks';
import { tilesFor } from './tiling';

const nameOf = (text: string): string => `meguri-${text.replaceAll(/[^\w-]+/gu, '_')}`;
const stopMark = ({ at, color, opacity }: Stop): Mark =>
  mark('stop', { offset: String(tidyPart(at)), 'stop-color': color, 'stop-opacity': opacity });
const saidOf = (stops: readonly Stop[]): string =>
  stops.map(({ at, color, opacity = 1 }) => [at, color, opacity].join('_')).join('-');

/** Something in a gradient that goes through the box of its form, and that gradient. */
function shaded(d: string, stops: readonly Stop[], to: 'down' | 'corner' | 'around'): Mark[] {
  const id = nameOf(`${to}-${saidOf(stops)}`);
  const marks = stops.map(stopMark);
  return [
    to === 'around'
      ? mark('radialGradient', { id }, marks)
      : mark(
          'linearGradient',
          { id, x1: 0, y1: 0, x2: to === 'down' ? 0 : 0.5, y2: to === 'down' ? 1 : 0.5 },
          marks,
        ),
    mark('path', { d, fill: `url(#${id})` }),
  ];
}
const text = (value: number): string => String(tidy(value));
const boxPath = (x: number, y: number, width: number, height: number): string =>
  `M${text(x)} ${text(y)}h${text(width)}v${text(height)}h${text(-width)}Z`;

const turnedBy = (angle: number, { x, y }: Point, marks: Mark[]): Mark[] =>
  angle % 360 === 0
    ? marks
    : [mark('g', { transform: `rotate(${text(angle)} ${text(x)} ${text(y)})` }, marks)];

function linear(paint: Paint, size: Size): Mark[] {
  const { width, height } = size;
  const angle = angleOf(paint);
  const [long, wide] = [longOf(angle, size), Math.hypot(width, height)];
  const d = boxPath((width - wide) / 2, (height - long) / 2, wide, long);
  return turnedBy(
    angle - 180,
    middleOf({ as: 'linear', stops: [] }, size),
    shaded(d, inOrder(paint), 'down'),
  );
}
function radial(paint: Paint, size: Size): Mark[] {
  const { middle, half, stops } = covering(paint, size);
  const d = boxPath(middle.x - half.x, middle.y - half.y, 2 * half.x, 2 * half.y);
  return shaded(d, stops, 'around');
}
/** Four parts, each with a gradient from the middle to its corner. Each goes a little over the next, so that no gap is seen. */
function diamond(paint: Paint, size: Size): Mark[] {
  const {
    middle: { x, y },
    half,
    stops,
  } = covering(paint, size);
  const d = boxPath(0, 0, half.x + 0.5, half.y + 0.5);
  const [gradient, corner] = shaded(d, stops, 'corner');
  if (gradient === undefined || corner === undefined) return [];
  const all = [
    [-1, -1],
    [1, -1],
    [-1, 1],
    [1, 1],
  ] as const;
  const turned = all.map(([right, down]) => {
    const at = `translate(${text(x - right * 0.25)} ${text(y - down * 0.25)}) scale(${String(right)} ${String(down)})`;
    return mark('g', { transform: at }, [corner]);
  });
  return [gradient, ...turned];
}

const parts = (color: string): number[] | undefined =>
  /^#[\da-f]{6}$/iu.test(color)
    ? [1, 3, 5].map((at) => Number.parseInt(color.slice(at, at + 2), 16))
    : undefined;
/** The color and how much of it there is, somewhere on the way. */
function colorAt(stops: readonly Stop[], at: number): { color: string; opacity: number } {
  const after = stops.findIndex((stop) => stop.at >= at);
  const next = stops[after] ?? stops.at(-1);
  const last = stops[Math.max(0, after - 1)] ?? next;
  if (next === undefined || last === undefined) return { color: '#000000', opacity: 1 };
  const way = next.at === last.at || after <= 0 ? 1 : (at - last.at) / (next.at - last.at);
  const mixed = (a: number, b: number): number => a + (b - a) * way;
  const [one, other] = [parts(last.color), parts(next.color)];
  const color =
    one === undefined || other === undefined
      ? (way < 0.5 ? last : next).color
      : `#${one
          .map((value, i) =>
            Math.round(mixed(value, other[i] ?? 0))
              .toString(16)
              .padStart(2, '0'),
          )
          .join('')}`;
  return { color, opacity: mixed(last.opacity ?? 1, next.opacity ?? 1) };
}
/** Into so many parts a circle is cut: with more, nobody sees a difference. */
const WEDGES = 120;
function conic(paint: Paint, size: Size): Mark[] {
  const { width, height } = size;
  const { x, y } = middleOf(paint, size);
  const far = Math.hypot(width, height) + Math.hypot(x - width / 2, y - height / 2);
  const stops = inOrder(paint);
  const isSolid = stops.every(({ opacity = 1 }) => opacity === 1);
  const spot = (turns: number): string => {
    const angle = 2 * Math.PI * turns;
    return `${text(x + far * Math.sin(angle))} ${text(y - far * Math.cos(angle))}`;
  };
  return Array.from({ length: WEDGES }, (_, i) => {
    const { color, opacity } = colorAt(stops, (i + 0.5) / WEDGES);
    // Each reaches under the next one, which would be seen through a color that is not solid
    const end = i === WEDGES - 1 ? 1 : (i + (isSolid ? 2 : 1)) / WEDGES;
    const d = `M${text(x)} ${text(y)}L${spot(i / WEDGES)}L${spot(end)}Z`;
    return mark('path', { d, fill: color, opacity: isSolid ? undefined : tidy(opacity) });
  });
}

const inColor = (forms: readonly string[], stop: Stop | undefined): Mark =>
  mark('path', { d: forms.join(''), fill: stop?.color, opacity: stop?.opacity });

/** More signs than that slow the drawing down, and are too small to be seen. */
const MOST = 4000;
function pattern(paint: Paint, size: Size): Mark[] {
  const { width, height } = size;
  const wide = Math.hypot(width, height);
  const isRows = paint.as === 'lines' || paint.as === 'grid';
  const gap = Math.max(paint.gap ?? GAP, wide / (isRows ? MOST : Math.sqrt(MOST)));
  const half = Math.min(gap, paint.size ?? SIZE) / 2;
  // From the middle on, so that it stays there when the shape gets another size
  const count = Math.ceil(wide / 2 / gap);
  const spots = Array.from({ length: 2 * count + 1 }, (_, i) => (i - count) * gap);
  const [x, y, reach] = [width / 2, height / 2, wide / 2 + gap];
  const rows = spots.map((at) => boxPath(x - reach, y + at - half, 2 * reach, 2 * half));
  const columns = spots.map((at) => boxPath(x + at - half, y - reach, 2 * half, 2 * reach));
  const round = `a${text(half)} ${text(half)} 0 1 0 `;
  const made: Record<string, () => string[]> = {
    lines: () => rows,
    grid: () => [...rows, ...columns],
    dots: () =>
      spots.flatMap((down) =>
        spots.map(
          (at) =>
            `M${text(x + at - half)} ${text(y + down)}${round}${text(2 * half)} 0${round}${text(-2 * half)} 0Z`,
        ),
      ),
    checks: () =>
      spots.flatMap((down, i) =>
        spots
          .filter((_, j) => (i + j) % 2 === 0)
          .map((at) => boxPath(x + at - gap / 2, y + down - gap / 2, gap, gap)),
      ),
  };
  if (paint.as !== 'grain') return [inColor(made[paint.as]?.() ?? [], paint.stops[0])];
  const grains = spots.flatMap((down, i) =>
    spots.map((at, j) => {
      const [right, below] = [chance(i, j, 1), chance(i, j, 2)];
      const place = [x + at + (right - 0.5) * gap - half, y + down + (below - 0.5) * gap - half];
      const d = boxPath(place[0] ?? 0, place[1] ?? 0, 2 * half, 2 * half);
      return { d, color: Math.floor(chance(i, j, 3) * paint.stops.length) };
    }),
  );
  return paint.stops.map((stop, i) =>
    inColor(
      grains.filter(({ color }) => color === i).map(({ d }) => d),
      stop,
    ),
  );
}

function marksOf(paint: Paint, size: Size, d: string): Mark[] {
  const [first] = paint.stops;
  if (paint.as === 'color')
    return [mark('path', { d, fill: first?.color, opacity: first?.opacity })];
  if (paint.as === 'picture') return cutTo(d, pictureFill(paint, size));
  if (paint.as === 'shape') return cutTo(d, tilesFor(paint, size));
  if (paint.as === 'radial') return cutTo(d, radial(paint, size));
  const middle = middleOf(isPattern(paint) ? { as: 'dots', stops: [] } : paint, size);
  if (isPattern(paint)) return cutTo(d, turnedBy(angleOf(paint), middle, pattern(paint, size)));
  if (paint.as === 'linear') return cutTo(d, linear(paint, size));
  return cutTo(
    d,
    paint.as === 'conic'
      ? turnedBy(angleOf(paint), middle, conic(paint, size))
      : diamond(paint, size),
  );
}
/** Each paint over the one before it, within the form `d`. */
export const paintMarks = (paints: readonly Paint[], size: Size, d: string): Mark[] =>
  size.width <= 0 || size.height <= 0
    ? []
    : paints.map((paint) =>
        mark('g', { opacity: paint.opacity, 'pointer-events': 'none' }, marksOf(paint, size, d)),
      );
