/** Marks that are blurred, the same everywhere or more and more towards one side. */
import { mark, tidy, type Mark } from '../canvas/marks';
import type { Size } from '../canvas/view';
import { strongest, type Effect } from '../effects';
import { longOf } from '../paintPlaces';
import { closed, pathText } from '../shapes/path';
import { cutTo } from './pictureMarks';

const nameOf = (name: string, ...parts: (string | number)[]): string =>
  `meguri-${name}-${parts.join('-').replaceAll(/[^\w-]/gu, '_')}`;

/** Blurred, with so much room around the shape for what is in them. */
export function blurred(
  marks: Mark[],
  blur: number,
  { width, height }: Size,
  room: number,
): Mark[] {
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

/** From one stripe to the next, the blur changes by about so much. */
const STEP = 1.5;
const MOST_STRIPES = 16;
/** So much of each stripe lies over the next one, so that nothing is seen between them. */
const OVER = 2;

export type Softened = {
  readonly size: Size;
  /** Around the shape, for what lies there. */
  readonly room: number;
  /** Goes into the names of its parts, which are its own. */
  readonly id: string;
};
/** As that effect says. */
export function softened(
  marks: Mark[],
  effect: Pick<Effect, 'blur' | 'until' | 'angle'>,
  { size, room, id }: Softened,
): Mark[] {
  const { blur, until = blur, angle = 180 } = effect;
  if (until === blur || strongest(effect) === 0) return blurred(marks, blur, size, room);
  const name = nameOf('whole', id);
  const count = Math.min(MOST_STRIPES, Math.max(2, Math.ceil(Math.abs(until - blur) / STEP)));
  const turn = (angle * Math.PI) / 180;
  const along = { x: Math.sin(turn), y: -Math.cos(turn) };
  const [long, far] = [longOf(angle, size), size.width + size.height + 2 * room];
  const spot = (down: number, across: number): readonly [number, number] => {
    const { x, y } = along;
    return [size.width / 2 + x * down - y * across, size.height / 2 + y * down + x * across];
  };
  const stripes = Array.from({ length: count }, (_, i) => {
    const [from, to] = [i / count - 0.5, (i + 1) / count - 0.5].map((part) => part * long);
    const [start, end] = [i === 0 ? -far : (from ?? 0), i === count - 1 ? far : (to ?? 0) + OVER];
    const d = pathText(
      closed(spot(start, -far), spot(start, far), spot(end, far), spot(end, -far)),
    );
    const own = tidy(blur + ((until - blur) * (i + 0.5)) / count);
    return cutTo(d, blurred([mark('use', { href: `#${name}` })], own, size, room));
  });
  return [mark('defs', {}, [mark('g', { id: name }, marks)]), ...stripes.flat()];
}
