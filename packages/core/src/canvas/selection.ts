/** Which things are chosen, by their ids, in the order they were chosen. */
export type Selection<Id extends string = string> = readonly Id[];

/** A press on a thing: it alone, or with Shift added to the others and taken away again. */
export function picked<Id extends string>(
  selection: Selection<Id>,
  id: Id,
  adds: boolean,
): Selection<Id> {
  if (!adds) return selection.length === 1 && selection[0] === id ? selection : [id];
  return selection.includes(id) ? selection.filter((other) => other !== id) : [...selection, id];
}

/** The things inside a frame that was drawn, with Shift beside those that were chosen before. */
export const framed = <Id extends string>(
  before: Selection<Id>,
  inside: readonly Id[],
  adds: boolean,
): Selection<Id> => (adds ? [...new Set([...before, ...inside])] : inside);

/** What is still chosen after a frame that takes away what is in it. */
export const without = <Id extends string>(
  before: Selection<Id>,
  inside: readonly Id[],
): Selection<Id> => before.filter((id) => !inside.includes(id));

/** The next thing in the order of the sheet, or the one before; none after the last. */
export function neighbor<Id extends string>(
  order: readonly Id[],
  selection: Selection<Id>,
  by: 1 | -1,
): Id | undefined {
  const last = selection.at(-1);
  if (last === undefined) return by === 1 ? order[0] : order.at(-1);
  const at = order.indexOf(last) + by;
  return at < 0 ? undefined : order[at];
}
