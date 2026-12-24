/** How one screen takes the place of another while a drawing is tried as a prototype. */
export const PASSAGES = ['fade', 'push', 'slide', 'over'] as const;
export const PASSAGE_SIDES = ['right', 'left', 'top', 'bottom'] as const;
export type PassageSide = (typeof PASSAGE_SIDES)[number];
/**
 * `push` moves both screens, `slide` moves the new one over the last, and `over` lays it on the last one, which stays
 * behind it, as a dialog or a menu does.
 */
export type Passage = {
  readonly as: (typeof PASSAGES)[number];
  /** Where the new one comes from. Left out, `push` and `slide` come from the right, and `over` stands in the middle. */
  readonly side?: PassageSide | undefined;
  /** In milliseconds. */
  readonly time: number;
};
export const PASSAGE_TIME = 300;
export const LONGEST_PASSAGE = 5000;
export const soundTime = (time: number): number =>
  Math.min(LONGEST_PASSAGE, Math.max(0, Math.round(time)));

const ACROSS: Readonly<Record<PassageSide, PassageSide>> = {
  right: 'left',
  left: 'right',
  top: 'bottom',
  bottom: 'top',
};
/** The same for the way back along a line with a head at both ends. */
export const turnedAround = (passage: Passage | undefined): Passage | undefined =>
  passage?.as === 'push' || passage?.as === 'slide'
    ? { ...passage, side: ACROSS[passage.side ?? 'right'] }
    : passage;
