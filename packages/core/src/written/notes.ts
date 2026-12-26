/** Notes in what a drawing says, for the kinds of Mermaid text that have their own statement for them. */
import type { SaidNote, Saying } from './saying';

/** Notes told apart: the line of one is no line of the text. */
export function withNotes({ nodes, groups, edges }: Saying, isFree: boolean): Saying {
  const notes = new Map<string, SaidNote>();
  nodes.forEach(({ shape, label }, id) => {
    if (shape !== 'note') return;
    const [key, line] = [...edges].find(([, { from, to }]) => from === id || to === id) ?? [];
    const of = line?.from === id ? line.to : line?.from;
    const other = nodes.get(of ?? '')?.shape;
    // Between two notes there can be none, and nothing is said of where all begins
    const isAlone = of === undefined || other === 'note' || other === 'start' || other === 'end';
    if (isAlone && !isFree) return;
    notes.set(id, isAlone ? { label, of: undefined } : { label, of, line: key });
  });
  const told = new Map(
    [...edges].filter(([, { from, to }]) =>
      [from, to].every((id) => nodes.get(id)?.shape !== 'note'),
    ),
  );
  const joined = new Set([...told.values()].flatMap(({ from, to }) => [from, to]));
  return {
    groups,
    notes,
    nodes: new Map(
      [...nodes].filter(
        ([id, { shape }]) =>
          shape !== 'note' && ((shape !== 'start' && shape !== 'end') || joined.has(id)),
      ),
    ),
    edges: told,
  };
}
