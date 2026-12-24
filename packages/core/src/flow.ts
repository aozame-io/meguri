/** What moves along a line, to show which way something goes. */
export type Flow = {
  readonly as: 'dash' | 'dot' | 'ring';
  readonly reverse: boolean;
  /** In milliseconds: for the dashes the time for 16 units of the way, and for the others that for the whole way. */
  readonly time?: number | undefined;
  /** How many dots or rings are on their way at once, and how wide they are. */
  readonly count?: number | undefined;
  readonly size?: number | undefined;
};
