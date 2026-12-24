/** What a line does where it crosses one that is drawn before it: a bow, a gap, a peak, or a gap between two strokes. */
export const JUMPS = ['arc', 'gap', 'sharp', 'line'] as const;
export type Jump = {
  readonly as: (typeof JUMPS)[number];
  /** How wide the place is, without the line itself. */
  readonly size: number;
};
/** The width in a file that says none. */
export const JUMP_SIZE = 6;
