/** Things whose name in the text is what they say: written on anew, they have another name everywhere. */
import type { Tongue } from './drawn';
import type { Saying } from './saying';

export type Renames = ReadonlyMap<string, string>;

export function renamesOf(
  was: Saying,
  now: Saying,
  { isName }: Tongue,
  taken: Iterable<string>,
): Renames {
  const renames = new Map<string, string>();
  if (isName === undefined) return renames;
  const used = new Set([...taken, ...now.nodes.keys(), ...now.groups.keys()]);
  [was.nodes, was.groups].forEach((all) => {
    all.forEach(({ label }, id) => {
      const next = (now.nodes.get(id) ?? now.groups.get(id))?.label;
      if (label !== id || next === undefined || next === id || used.has(next) || !isName(next))
        return;
      used.add(next);
      renames.set(id, next);
    });
  });
  return renames;
}

const PART = /^(?<part>(?:row|rule) \d+|start|end) of (?<name>.*)$/su;
/** The name that a thing has after them, or the part of one. */
export function nameAfter(renames: Renames, id: string): string {
  const own = renames.get(id);
  if (own !== undefined) return own;
  const { part, name } = PART.exec(id)?.groups ?? {};
  if (part === undefined || name === undefined) return id;
  const { inner = name, number = '' } = /^(?<inner>.*)(?<number> \d+)$/su.exec(name)?.groups ?? {};
  const next = renames.get(name) ?? `${renames.get(inner) ?? inner}${number}`;
  return `${part} of ${next}`;
}

/** The same with the new names. */
export function renamed({ nodes, groups, edges, notes }: Saying, renames: Renames): Saying {
  const after = (id: string): string => nameAfter(renames, id);
  const inGroup = (id: string | undefined): string | undefined =>
    id === undefined ? undefined : after(id);
  const moved = <T extends { readonly label: string; readonly group: string | undefined }>(
    all: ReadonlyMap<string, T>,
  ): Map<string, T> =>
    new Map(
      [...all].map(([id, one]) => [
        after(id),
        { ...one, label: renames.get(id) ?? one.label, group: inGroup(one.group) },
      ]),
    );
  return {
    nodes: moved(nodes),
    groups: moved(groups),
    edges: new Map(
      [...edges].map(([key, edge]) => [
        key,
        { ...edge, from: after(edge.from), to: after(edge.to) },
      ]),
    ),
    notes:
      notes && new Map([...notes].map(([id, note]) => [id, { ...note, of: inGroup(note.of) }])),
  };
}
