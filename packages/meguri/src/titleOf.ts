/** What a table or a column is called, with what is said of it, as it stands in the drawing. */
export const titleOf = ({
  name,
  note = '',
}: {
  readonly name: string;
  readonly note?: string | undefined;
}): string => (note === '' ? name : `${name} (${note})`);
