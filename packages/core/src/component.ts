/** Components: a shape that others are copies of. What is changed in it is changed in them, where they are still alike. */

/** What makes a shape a component. */
export type Component = {
  /** As it is called in lists; empty for one that goes by its text. */
  readonly name: string;
  /** The same for all variants of one component. */
  readonly set?: string | undefined;
  /** What this one is called beside the other variants. */
  readonly kind?: string | undefined;
};
