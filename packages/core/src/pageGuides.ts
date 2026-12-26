/** Guide lines across a page: nobody sees them but who edits it, and what is moved lines up with them. */
import type { Point } from './canvas/geometry';

/** Where they are on the sheet: under `x` those that go from top to bottom, under `y` those from side to side. */
export type PageGuides = Readonly<Record<keyof Point, readonly number[]>>;
export type GuideAxis = keyof PageGuides;

export const GUIDE_AXES = ['x', 'y'] as const satisfies readonly GuideAxis[];
export const NO_GUIDES: PageGuides = { x: [], y: [] };

type Guided = { readonly guides?: PageGuides | undefined };
/**
 * The page with a guide line at `to`, in place of the one that is `which` among those of its axis, or as another one.
 * Without `to` that one is gone.
 */
export function withGuide<P extends Guided>(
  page: P,
  { axis, which }: { axis: GuideAxis; which?: number | undefined },
  to: number | undefined,
): P {
  const { guides = NO_GUIDES } = page;
  const all = guides[axis];
  const next = {
    ...guides,
    [axis]: all.toSpliced(which ?? all.length, 1, ...(to === undefined ? [] : [to])),
  };
  const hasSome = GUIDE_AXES.some((one) => next[one].length > 0);
  return { ...page, guides: hasSome ? next : undefined };
}
