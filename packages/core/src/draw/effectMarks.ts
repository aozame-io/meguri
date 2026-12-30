/** The shadows and the blur of a shape, besides its usual shadow. */
import type { Point } from '../canvas/geometry';
import { mark, tidy, type Mark } from '../canvas/marks';
import type { Size } from '../canvas/view';
import { castReach, effectOf, strongest, type Effect } from '../effects';
import { lightsOf } from '../glass';
import { shownOf } from '../layered';
import type { Look, Shape } from '../model';
import { closed, mapped, pathText, type Path } from '../shapes/path';
import { cutTo } from './pictureMarks';
import { blurred, softened } from './softening';

/** For a text that is longer than its shape. */
const AROUND = 200;

/** The form moved, and so much smaller on each side. */
export function placed(form: Path, { width, height }: Size, { x, y }: Point, by: number): string {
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
    ...own('glass').flatMap((effect) =>
      lightsOf(effect).map((light) => innerMark(form, size, light)),
    ),
    ...own('inner').map((effect) => innerMark(form, size, effect)),
  ];
  return all;
}
/** All of a shape, with its text. */
export function blurredWhole(
  marks: Mark[],
  { look, id }: Pick<Shape, 'look' | 'id'>,
  size: Size,
): Mark[] {
  const effect = effectOf(look, 'blur');
  if (effect === undefined) return marks;
  // Its lines and what stands beside it are there too
  const room = castReach(look) + look.strokeWidth * 2 + strongest(effect) * 2 + AROUND;
  return softened(marks, effect, { size, room, id });
}
