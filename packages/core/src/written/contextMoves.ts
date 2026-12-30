/** Writes a C4 diagram of Mermaid anew after its drawing was changed, also where a boundary was moved with all in it. */
import { contextLines, filled, recolored } from './contextLooks';
import { CONTEXT_GRAMMAR } from './contextScribe';
import { entriesOf } from './lineEntries';
import { rewriteLines } from './lineScribe';
import { joinedPieces } from './pieces';
import type { Renames } from './renames';
import type { Rewritten, Saying } from './saying';

const NO_NAMES: Renames = new Map();
const rewriteAll = rewriteLines(CONTEXT_GRAMMAR);

type Moved = {
  readonly text: string;
  readonly was: Saying;
  /** The numbers that the relations had before, as they come now. */
  readonly order: readonly string[];
};
/** The first boundary that lies in another one now, which the text knows. */
const movedIn = (was: Saying, now: Saying): string | undefined =>
  [...now.groups].find(([id, { group }]) => {
    const before = was.groups.get(id);
    const isKnown = group === undefined || was.groups.has(group);
    return before !== undefined && before.group !== group && isKnown;
  })?.[0];

/** The text with one boundary, and all in it, where it lies now. */
function withMoved(text: string, was: Saying, now: Saying): Moved | undefined {
  const id = movedIn(was, now);
  if (id === undefined) return undefined;
  const { head, lines, rest } = contextLines(text);
  const entries = entriesOf(lines, CONTEXT_GRAMMAR, NO_NAMES, was);
  const to = now.groups.get(id)?.group;
  const first = entries.findIndex(
    ({ statement }) => statement.kind === 'open' && statement.id === id,
  );
  const last = entries.findIndex(({ ends }) => ends === id);
  const at = to === undefined ? entries.length : entries.findIndex(({ ends }) => ends === to);
  if (first === -1 || last === -1 || at === -1 || (at > first && at <= last)) return undefined;
  const block = entries.slice(first, last + 1);
  const others = (part: typeof entries): typeof entries =>
    part.filter((entry) => !block.includes(entry));
  const next = [...others(entries.slice(0, at)), ...block, ...others(entries.slice(at))];
  const groups = [...was.groups].map(
    ([name, group]) => [name, name === id ? { label: group.label, group: to } : group] as const,
  );
  return {
    text: joinedPieces(head, next, rest),
    was: { ...was, groups: new Map(groups) },
    order: next.flatMap(({ line }) => (line === undefined ? [] : [line])),
  };
}
/** The same with the numbers that the relations have in the new order. */
const underNumbers = (saying: Saying, order: readonly string[]): Saying => ({
  ...saying,
  edges: new Map(
    [...saying.edges].map(([key, edge]) => {
      const at = order.indexOf(key);
      return [at === -1 ? key : String(at), edge];
    }),
  ),
});

export function rewriteContexts(text: string, was: Saying, now: Saying): Rewritten {
  const moved = withMoved(text, was, now);
  if (moved !== undefined) {
    const { order } = moved;
    const next = rewriteContexts(
      moved.text,
      underNumbers(moved.was, order),
      underNumbers(now, order),
    );
    return { ...next, edges: next.edges.map((key) => order[Number(key)] ?? key) };
  }
  const next = rewriteAll(text, was, now, NO_NAMES);
  return { ...next, text: filled(recolored(next.text, now, next.edges)) };
}
