/**
 * What a shape shows, as the data `screen` of it says: the id of a story, and maybe after how many interactions of its
 * play function: `shop-form--sent#2`. An id has no `#` in it.
 */
export type StoryName = { readonly id: string; readonly until: number | undefined };

export const nameFor = (id: string, until: number): string => `${id}#${String(until)}`;

export function storyNamed(name: string): StoryName {
  const { id = name, until } = /^(?<id>[^#]*)#(?<until>\d+)$/u.exec(name)?.groups ?? {};
  return { id, until: until === undefined ? undefined : Number(until) };
}
