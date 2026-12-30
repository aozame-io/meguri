/** Components: a shape that others are copies of. What is changed in it is changed in them, where they are still alike. */
import type { ThingId } from './brands';

/** One more way in which variants differ, such as the size beside the state. */
export type Trait = { readonly name: string; readonly value: string };

/** What makes a shape a component. */
export type Component = {
  /** As it is called in lists; empty for one that goes by its text. */
  readonly name: string;
  /** What it is for and how it is used, for those who take a copy. */
  readonly note?: string | undefined;
  /** The address of a page with more on it. */
  readonly site?: string | undefined;
  /** The same for all variants of one component. */
  readonly set?: ThingId | undefined;
  /** What this one is called beside the other variants. */
  readonly kind?: string | undefined;
  /** In what `kind` tells the variants apart, such as “State”. */
  readonly kindName?: string | undefined;
  /** In what else they differ, in the same order for all variants of one component. */
  readonly also?: readonly Trait[] | undefined;
  /** The id of the variant that a copy becomes when it is pressed while the screens are tried. */
  readonly press?: ThingId | undefined;
  /** The id of the one that it is while the pointer is over it. */
  readonly hover?: ThingId | undefined;
};
