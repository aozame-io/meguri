/** What part of an endless sheet is in sight: `x` and `y` are the point of the sheet at the top left corner. */
import { grow, type Box, type Point, type ScreenPoint } from './geometry';

export type View = Point & { readonly scale: number };
export type Size = { readonly width: number; readonly height: number };

const MIN_SCALE = 0.1;
/** So much smaller something long gets, to be seen as a whole. */
const MOST_SMALLER = 0.75;
export const MAX_SCALE = 8;
/** The scales the zoom buttons stop at. */
const STEPS = [0.1, 0.25, 0.5, 0.75, 1, 1.25, 1.5, 2, 3, 4, 6, 8];

const held = (scale: number): number => Math.min(MAX_SCALE, Math.max(MIN_SCALE, scale));

export const toSheet = (view: View, { x, y }: ScreenPoint): Point => ({
  x: view.x + x / view.scale,
  y: view.y + y / view.scale,
});
/** The point of the sheet under a pointer over this element. */
export const pointOn =
  (host: Element, view: () => View) =>
  ({ clientX, clientY }: { clientX: number; clientY: number }): Point => {
    const { left, top } = host.getBoundingClientRect();
    return toSheet(view(), { x: clientX - left, y: clientY - top });
  };
export const toScreen = (view: View, { x, y }: Point): ScreenPoint => ({
  x: (x - view.x) * view.scale,
  y: (y - view.y) * view.scale,
});

/** Another scale, with the point of the sheet under `at` (a place on the screen) staying there. */
export function zoomedAt(view: View, at: ScreenPoint, wanted: number): View {
  const scale = held(wanted);
  const under = toSheet(view, at);
  return { scale, x: under.x - at.x / scale, y: under.y - at.y / scale };
}

/** Moved by a number of pixels on the screen, as a hand moves paper. */
export const pushed = (view: View, by: ScreenPoint): View => ({
  ...view,
  x: view.x - by.x / view.scale,
  y: view.y - by.y / view.scale,
});

export function nextStep(scale: number, by: 1 | -1): number {
  const found =
    by === 1
      ? STEPS.find((step) => step > scale + 0.001)
      : STEPS.findLast((step) => step < scale - 0.001);
  return found ?? held(scale);
}

/** The box in the middle of the screen, as large as it fits, and not larger than `most`. */
export function fitted(box: Box, screen: Size, gap = 32, most = 1): View {
  const scale = held(
    Math.min(
      most,
      (screen.width - 2 * gap) / Math.max(1, box.width),
      (screen.height - 2 * gap) / Math.max(1, box.height),
    ),
  );
  return {
    scale,
    x: box.x + box.width / 2 - screen.width / scale / 2,
    y: box.y + box.height / 2 - screen.height / scale / 2,
  };
}

/** The same for something long: rather than much smaller than the screen is wide, its lower part is out of sight. */
export function fittedLong(box: Box, screen: Size, gap = 16): View {
  const whole = fitted(box, screen, gap);
  const scale = held(Math.min(1, (screen.width - 2 * gap) / Math.max(1, box.width)));
  return whole.scale >= scale * MOST_SMALLER
    ? whole
    : {
        scale,
        x: box.x + box.width / 2 - screen.width / scale / 2,
        y: box.y - gap / scale,
      };
}

/** Where the sight begins on one axis, so that `size` from `start` is in it. */
const along = (from: number, size: number, start: number, sight: number): number => {
  if (start < from || size > sight) return start;
  return start + size > from + sight ? start + size - sight : from;
};

/** Moved just as far as is needed for the box to be in sight. */
export function reveal(view: View, box: Box, screen: Size, gap = 24): View {
  const { x, y, width, height } = grow(box, gap / view.scale);
  const [wide, high] = [screen.width / view.scale, screen.height / view.scale];
  return { ...view, x: along(view.x, width, x, wide), y: along(view.y, height, y, high) };
}

/** Where the sight begins on one axis, so that `size` from `from` stays in it. */
const heldAlong = (from: number, size: number, start: number, sight: number): number => {
  const ends = [from, from + size - sight];
  return Math.min(Math.max(start, Math.min(...ends)), Math.max(...ends));
};

/**
 * Moved back as far as is needed for the box not to get lost: where there is room, all of it stays in sight, and where there is less,
 * nothing but the box is seen. A page stays in the middle where there is room.
 */
export function holding(view: View, box: Box, screen: Size, isPage = false, gap = 24): View {
  const { x, y, width, height } = grow(box, gap / view.scale);
  const [wide, high] = [screen.width / view.scale, screen.height / view.scale];
  const heldOn = (from: number, size: number, start: number, sight: number): number =>
    isPage && size <= sight ? from + (size - sight) / 2 : heldAlong(from, size, start, sight);
  return {
    ...view,
    x: heldOn(x, width, view.x, wide),
    y: heldOn(y, height, view.y, high),
  };
}
