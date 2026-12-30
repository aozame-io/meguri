/** What becomes of a paint when it gets another kind or another color. */
import type { Color } from '@meguri-dev/core';
import { isBlend, type Paint, type Stop } from '@meguri-dev/core/internal';

export const FIRST = '#7b61ff';
const LAST = '#ffffff';
/** From the color of the fill to another one, so that something is seen at once. */
export const begun = (fill: Color | undefined): Paint => ({
  as: 'linear',
  stops: [
    { at: 0, color: fill === undefined || fill === LAST ? FIRST : fill },
    { at: 1, color: fill === undefined || fill === LAST ? '#ffd166' : LAST },
  ],
});
/** A gradient needs two colors. The one of a pattern has to be seen on the fill. */
export function turnedInto(paint: Paint, as: Paint['as'], fill: string | undefined): Paint {
  const next = { ...paint, as, angle: undefined };
  const [only, second] = paint.stops;
  if (only === undefined) return next;
  if (!isBlend(next)) {
    const seen = paint.stops.find(({ color }) => color !== fill) ?? only;
    // All colors of grain are seen
    const others = as === 'grain' ? [] : paint.stops.filter((stop) => stop !== seen);
    return { ...next, stops: [seen, ...others] };
  }
  return second === undefined
    ? {
        ...next,
        stops: [
          { ...only, at: 0 },
          { at: 1, color: LAST },
        ],
      }
    : next;
}
/** Another color in the middle of the widest gap. */
export function withStop({ stops }: Paint): Stop[] {
  const all = stops.toSorted((a, b) => a.at - b.at);
  const gaps = all.map(({ at }, i) => (all[i + 1]?.at ?? at) - at);
  const widest = gaps.indexOf(Math.max(...gaps));
  const [before, after] = [all[widest], all[widest + 1]];
  const at = ((before?.at ?? 0) + (after?.at ?? 1)) / 2;
  return all.toSpliced(widest + 1, 0, { at, color: after?.color ?? FIRST });
}
