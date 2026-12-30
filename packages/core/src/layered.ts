/** Paints, effects and lines that lie over each other on one shape: which of them are shown, and in which order. */
export type Hideable = {
  /** It stays in its place and keeps what it is, but is not drawn. */
  readonly off?: true | undefined;
};
/** Those that are drawn, or nothing where there are none. */
export function shownOf<Of extends Hideable>(all: readonly Of[] | undefined): Of[] | undefined {
  const shown = (all ?? []).filter(({ off }) => off === undefined);
  return shown.length === 0 ? undefined : shown;
}
export const turnedOff = <Of extends Hideable>(one: Of): Of => ({
  ...one,
  off: one.off === undefined ? true : undefined,
});
/** One of them in the place of the next one, and the next one in its place. */
export const swapped = <Of>(all: readonly Of[], at: number, by: -1 | 1): readonly Of[] => {
  const [one, other] = [all[at], all[at + by]];
  return one === undefined || other === undefined ? all : all.with(at, other).with(at + by, one);
};
