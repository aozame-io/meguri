/** What is kept with a thing beside its text and its look. */

/** One thing that is known about a thing: `owner`, `Mika`. */
export type Datum = { readonly name: string; readonly value: string };
export type About = {
  /** What it is called in lists, where that is not its text. A component has a name of its own for that. */
  readonly name?: string | undefined;
  /** Where a click leads: an address, or a page of the drawing. */
  readonly link?: string | undefined;
  /** Shown while the pointer rests on it. */
  readonly tooltip?: string | undefined;
  /** Each name once. */
  readonly data?: readonly Datum[] | undefined;
  /** Whether `%name%` in the text is filled in with the data of that name. */
  readonly placeholders?: boolean | undefined;
  /** Names that it shares with others, to choose and hide them together. None has a space in it. */
  readonly tags?: readonly string[] | undefined;
  readonly told?: Told | undefined;
};

/** The tags in a text with spaces between them, each once. */
export const tagsIn = (text: string): string[] => [
  ...new Set(text.split(/\s+/u).filter((tag) => tag !== '')),
];

/** How a thing came out of a text. */
export type Told = {
  /** The text itself, on the group that holds all that was made of it. */
  readonly text?: string | undefined;
  /** What a thing in there is called, so that it is found again when the text was changed. */
  readonly key?: string | undefined;
};
