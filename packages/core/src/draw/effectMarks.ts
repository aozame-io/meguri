/** The shadows and the blur of a shape, besides its usual shadow. */
import { mark, tidy, type Mark } from '../canvas/marks';
import type { Size } from '../canvas/view';
import { blurOf, castReach, type Effect } from '../effects';
import { shownOf } from '../layered';
import type { Look } from '../model';
import { closed, mapped, pathText, type Path } from '../shapes/path';
import { cutTo } from './pictureMarks';

/** For a text that is longer than its shape. */
const AROUND = 200;

const nameOf = (name: string, ...parts: (string | number)[]): string =>
  `meguri-${name}-${parts.join('-').replaceAll(/[^\w-]/gu, '_')}`;

/** Blurred, with so much room around the shape for what is in them. */
function blurred(marks: Mark[], blur: number, { width, height }: Size, room: number): Mark[] {
  if (blur === 0) return marks;
  const [wide, high, around] = [width, height, room].map(Math.ceil);
  const box = { wide: wide ?? 0, high: high ?? 0, around: around ?? 0 };
  // The same in every drawing with such a shape
  const id = nameOf('soft', tidy(blur), box.wide, box.high, box.around);
  const place = {
    x: -box.around,
    y: -box.around,
    width: box.wide + 2 * box.around,
    height: box.high + 2 * box.around,
  };
  return [
    mark('filter', { id, filterUnits: 'userSpaceOnUse', ...place }, [
      mark('feGaussianBlur', { stdDeviation: tidy(blur / 2) }),
    ]),
    mark('g', { filter: `url(#${id})` }, marks),
  ];
}
/** The form moved, and so much smaller on each side. */
function placed(form: Path, { width, height }: Size, { x, y }: Effect, by: number): string {
  const part = (long: number): number => (long <= 0 ? 1 : Math.max(0, (long - 2 * by) / long));
  const [across, down] = [part(width), part(height)];
  return pathText(
    mapped(form, (at) => ({
      x: x + width / 2 + (at.x - width / 2) * across,
      y: y + height / 2 + (at.y - height / 2) * down,
    })),
  );
}
/** Seen through as a whole, also where the line of a wider one lies over its fill. A color with a part of its own stays on dark paper. */
const seenAs = ({ opacity }: Effect, marks: Mark[]): Mark =>
  mark('g', { opacity: tidy(opacity), 'pointer-events': 'none' }, marks);

function castMarks(form: Path, size: Size, effect: Effect, isRound: boolean): Mark {
  const { color, x, y, blur, spread } = effect;
  const wider =
    spread > 0
      ? {
          stroke: color,
          'stroke-opacity': 1,
          'stroke-width': tidy(2 * spread),
          'stroke-linejoin': isRound ? 'round' : 'miter',
        }
      : {};
  const d = placed(form, size, effect, Math.max(0, -spread));
  const room = Math.max(Math.abs(x), Math.abs(y)) + Math.max(0, spread) * 4 + 2 * blur;
  const cast = mark('path', { d, fill: color, 'fill-opacity': 1, ...wider });
  return seenAs(effect, blurred([cast], blur, size, room));
}
/** All around the form, seen only within it. */
function innerMark(form: Path, size: Size, effect: Effect): Mark {
  const { color, x, y, blur, spread } = effect;
  const room = Math.max(Math.abs(x), Math.abs(y)) + Math.abs(spread) + 2 * blur + 2;
  const [near, wide, high] = [-room, size.width + room, size.height + room];
  const around = pathText(closed([near, near], [wide, near], [wide, high], [near, high]));
  const cast = mark('path', {
    d: `${around}${placed(form, size, effect, spread)}`,
    fill: color,
    'fill-opacity': 1,
    'fill-rule': 'evenodd',
  });
  return seenAs(effect, cutTo(pathText(form), blurred([cast], blur, size, room)));
}

type Drawn = {
  /** What it is made of, without its effects. */
  readonly marks: Mark[];
  readonly form: Path;
  readonly size: Size;
  /** Whether it has a form that can cast a shadow. */
  readonly casts: boolean;
};
/** The shape between its shadows and those inside of it, and all of it blurred. The first effect lies on top. */
export function withEffects({ marks, form, size, casts }: Drawn, look: Look): Mark[] {
  const effects = shownOf(look.effects);
  if (effects === undefined) return marks;
  const own = (as: Effect['as']): Effect[] =>
    casts ? effects.filter((effect) => effect.as === as).toReversed() : [];
  const all = [
    ...own('shadow').map((effect) => castMarks(form, size, effect, look.rounded)),
    ...marks,
    ...own('inner').map((effect) => innerMark(form, size, effect)),
  ];
  return all;
}
/** All of a shape, with its text. */
export function blurredWhole(marks: Mark[], look: Look, size: Size): Mark[] {
  const blur = blurOf(look);
  // Its lines and what stands beside it are there too
  const room = castReach(look) + look.strokeWidth * 2 + blur * 2 + AROUND;
  return blur === 0 ? marks : blurred(marks, blur, size, room);
}
