/** Lines that are more than one plain stroke: two beside each other, the outline of a broad arrow, a pipe or a wire. */
export type Body =
  /** `width` is from one stroke to the other. */
  | { readonly as: 'double'; readonly width: number }
  /** `width` is that of the shaft, and `start` and `end` say by how much the heads are wider. */
  | {
      readonly as: 'arrow';
      readonly width: number;
      readonly start: number;
      readonly end: number;
    }
  /** Filled, and `start` wide where it begins and `end` where it ends. */
  | { readonly as: 'taper'; readonly start: number; readonly end: number }
  /** Closed at both ends, and filled. `width` is as for two strokes. */
  | { readonly as: 'pipe'; readonly width: number }
  /** One stroke with dashes of another color on it, or with that color inside. */
  | { readonly as: 'wire' }
  | { readonly as: 'lined' }
  /** Lightning from one end to the other, and a line with a jolt in its middle and a head at its end. */
  | { readonly as: 'bolt' }
  | { readonly as: 'zigzag' };
/** Whether the color of a shape inside is one of the line as well. */
export const isFilled = (body: Body | undefined): boolean =>
  body !== undefined && body.as !== 'double' && body.as !== 'zigzag';

/** How far the line reaches to the side of its way. */
export const reachOf = (body: Body | undefined): number => {
  if (body?.as === 'taper') return Math.max(body.start, body.end) / 2;
  // The longer it is, the further it reaches: this is enough for most
  if (body?.as === 'bolt' || body?.as === 'zigzag') return 30;
  if (body === undefined || !('width' in body)) return 0;
  return (body.width + (body.as === 'arrow' ? Math.max(body.start, body.end) : 0)) / 2;
};
