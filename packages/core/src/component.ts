/** Components: a shape that others are copies of. What is changed in it is changed in them, where they are still alike. */

/** What makes a shape a component. */
export type Component = {
  /** As it is called in lists; empty for one that goes by its text. */
  readonly name: string;
  /** The same for all variants of one component. */
  readonly set?: string | undefined;
  /** What this one is called beside the other variants. */
  readonly kind?: string | undefined;
  /** The id of the variant that a copy becomes when it is pressed while the screens are tried. */
  readonly press?: string | undefined;
  /** The id of the one that it is while the pointer is over it. */
  readonly hover?: string | undefined;
};
