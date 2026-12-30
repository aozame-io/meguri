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
  readonly means?: Means | undefined;
};

export const datumOf = ({ data }: About, name: string): string | undefined => {
  const value = data?.find((datum) => datum.name === name)?.value;
  return value === '' ? undefined : value;
};
/** With another value under that name, or with none; the other data stays in its order. */
export function withDatum<T extends About>(thing: T, name: string, value: string | undefined): T {
  const data = thing.data ?? [];
  const next =
    value === undefined
      ? data.filter((datum) => datum.name !== name)
      : data.some((datum) => datum.name === name)
        ? data.map((datum) => (datum.name === name ? { name, value } : datum))
        : [...data, { name, value }];
  return { ...thing, data: next.length === 0 ? undefined : next };
}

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

/** What stands for a part of a design for a database: its cards, and the lines that they ask for. */
export const DESIGN_MEANINGS = {
  dynamo: ['dynamoTable', 'dynamoItem', 'dynamoReads', 'dynamoAnswer'],
  mongo: ['mongoCollection', 'mongoReads', 'mongoAnswer', 'mongoLink'],
} as const;
export const MEANINGS = [
  'table',
  'column',
  'relation',
  ...DESIGN_MEANINGS.dynamo,
  ...DESIGN_MEANINGS.mongo,
] as const;
/** What something stands for: the first three also of what was drawn freely before. */
export type Means = {
  readonly as: (typeof MEANINGS)[number];
  /**
   * How it was before that, as `editor/before.ts` writes it, so that it can be so again. Whoever writes a file leaves it
   * out: `file/meant.ts` makes a table or a relation of it when the file is opened.
   */
  readonly was?: string | undefined;
};
