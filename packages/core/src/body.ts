/** Lines that are more than one stroke: two beside each other, or the outline of a broad arrow. */
export type Body =
  /** `width` is from one stroke to the other. */
  | { readonly as: 'double'; readonly width: number }
  /** `width` is that of the shaft, and `start` and `end` say by how much the heads are wider. */
  | {
      readonly as: 'arrow';
      readonly width: number;
      readonly start: number;
      readonly end: number;
    };

/** How far the line reaches to the side of its way. */
export const reachOf = (body: Body | undefined): number => {
  if (body === undefined) return 0;
  return (body.width + (body.as === 'arrow' ? Math.max(body.start, body.end) : 0)) / 2;
};
