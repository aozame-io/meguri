/** Parts of a JSON file that anybody may have changed by hand: what has another form counts as not there. */
export type Entry = Readonly<Record<string, unknown>>;

export const isEntry = (value: unknown): value is Entry =>
  typeof value === 'object' && value !== null && !Array.isArray(value);
export const entryIn = (from: Entry, name: string): Entry => {
  const value = from[name];
  return isEntry(value) ? value : {};
};
export const listIn = (from: Entry, name: string): readonly unknown[] => {
  const value = from[name];
  return Array.isArray(value) ? value : [];
};
export const entriesIn = (from: Entry, name: string): Entry[] =>
  listIn(from, name).filter((one) => isEntry(one));
export const textIn = (from: unknown, name: string): string => {
  const value = isEntry(from) ? from[name] : undefined;
  return typeof value === 'string' ? value : '';
};
export const textsIn = (from: Entry, name: string): string[] =>
  listIn(from, name).filter((one) => typeof one === 'string');
