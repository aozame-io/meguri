/** How one screen takes the place of another while a drawing is tried as a prototype. */
export const PASSAGES = ['fade', 'morph', 'push', 'slide', 'over', 'swap', 'scroll'] as const;
export const PASSAGE_SIDES = ['right', 'left', 'top', 'bottom'] as const;
export type PassageSide = (typeof PASSAGE_SIDES)[number];
/** Where a screen can lie on another one. `under` is below what was pressed, as a menu. */
export const PASSAGE_PLACES = [
  ...PASSAGE_SIDES,
  'topLeft',
  'topRight',
  'bottomLeft',
  'bottomRight',
  'under',
] as const;
export type PassagePlace = (typeof PASSAGE_PLACES)[number];
/** How the speed goes. `spring` goes a little too far, and comes back. Left out, it is `out`: slower at the end. */
export const PASSAGE_EASES = ['out', 'in', 'both', 'even', 'spring'] as const;
export type PassageEase = (typeof PASSAGE_EASES)[number];
/**
 * `morph` moves the things that are on both screens to their new places, and the others fade. `push` moves both screens, `slide` moves the new one over the last, and `over` lays it on the last one, which stays
 * behind it, as a dialog or a menu does. `swap` puts it in the place of the one that lies on top, and `scroll` stays on
 * the screen and brings the place into sight that the line leads to.
 */
export type Passage = {
  readonly as: (typeof PASSAGES)[number];
  /**
   * Where the new one comes from. Left out, `push` and `slide` come from the right, and `over` stands in the middle.
   * Only `over` knows the corners and `under`.
   */
  readonly side?: PassagePlace | undefined;
  /** In milliseconds. */
  readonly time: number;
  readonly ease?: PassageEase | undefined;
  /** For `over`: the color on the screen behind it, or `none`. Left out, it is darkened. */
  readonly shade?: string | undefined;
  /** For `over`: whether it stays when someone presses beside it. */
  readonly keeps?: boolean | undefined;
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
/** The side that a screen comes in from. */
export const sideOf = ({ side }: Passage): PassageSide =>
  PASSAGE_SIDES.find((one) => one === side) ??
  (side === 'topLeft' || side === 'bottomLeft' ? 'left' : 'right');
/** The same for the way back along a line with a head at both ends. */
export const turnedAround = (passage: Passage | undefined): Passage | undefined =>
  passage?.as === 'push' || passage?.as === 'slide'
    ? { ...passage, side: ACROSS[sideOf(passage)] }
    : passage;
