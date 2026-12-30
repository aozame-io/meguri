/** What a page does by itself when it is shown to others. */
export type Opening = {
  /** The steps, written as in a link that does something: `data:action/json,` and the list. */
  readonly link: string;
  /** Left out, it begins again when it is over. */
  readonly once?: true | undefined;
  /** It is kept, and does not go on. */
  readonly off?: true | undefined;
};
