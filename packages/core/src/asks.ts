/** What the copies of a component are asked for: something in it that each of them can have another of. */

/** By what a copy can differ there: its words, whether it is there, and which component it is a copy of. */
export const ASKS = ['words', 'shown', 'swap'] as const;
export type AskKind = (typeof ASKS)[number];
/** The names under which copies are asked. Things with the same name have one answer together. */
export type Asks = {
  readonly words?: string | undefined;
  readonly shown?: string | undefined;
  readonly swap?: string | undefined;
  /** Whether a copy can hold there whatever it likes. What lies there in the component is only what it begins with. */
  readonly slot?: boolean | undefined;
};
export const asksNothing = ({ words, shown, swap, slot }: Asks): boolean =>
  (words ?? shown ?? swap) === undefined && slot !== true;
