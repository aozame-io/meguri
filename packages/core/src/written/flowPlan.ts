/** What stays of a flowchart of Mermaid when it is written anew, and what has been written of it already. */
import type { FlowText, Item, Link, Mention } from './flowItems';
import { dressed } from './flowWords';
import type { Saying } from './saying';

const itemsIn = (items: readonly Item[]): Item[] =>
  items.flatMap((item) => (item.kind === 'block' ? [item, ...itemsIn(item.items)] : [item]));

export type Plan = ReturnType<typeof planFor>;
export function planFor(text: FlowText, was: Saying, now: Saying) {
  const all = itemsIn(text.items);
  const numbers = new Map<Link, number>();
  /** The numbers that Mermaid gives to the lines, in the order of the text. */
  let count = 0;
  /** How many lines stand above each statement. */
  const linesBefore = new Map<Item, number>();
  all.forEach((item) => {
    linesBefore.set(item, count);
    if (item.kind !== 'chain') return;
    item.links.forEach((link, i) => {
      numbers.set(link, count);
      count += (item.lists[i]?.length ?? 0) * (item.lists[i + 1]?.length ?? 0);
    });
  });

  const wasGroup = (id: string): string | undefined =>
    (was.nodes.get(id) ?? was.groups.get(id))?.group;
  const nowGroup = (id: string): string | undefined =>
    (now.nodes.get(id) ?? now.groups.get(id))?.group;
  const isHere = (id: string): boolean => now.nodes.has(id) || now.groups.has(id);
  const isKnown = (id: string): boolean => was.nodes.has(id) || was.groups.has(id);
  const hasMoved = (id: string): boolean => isKnown(id) && wasGroup(id) !== nowGroup(id);
  /** A mention in a group puts a thing there. */
  const isKept = ({ id }: Mention, group: string | undefined): boolean =>
    !isKnown(id) ||
    (isHere(id) && (!hasMoved(id) || group === undefined || group === nowGroup(id)));

  // The place that says what a node looks like: the last one that does, or else the first that names it
  const dresses = new Map<Mention, string>();
  const known = new Map<string, Mention>();
  const visit = (items: readonly Item[], group: string | undefined): void => {
    items.forEach((item) => {
      if (item.kind === 'block') visit(item.items, now.groups.has(item.id) ? item.id : group);
      if (item.kind !== 'chain') return;
      item.lists.flat().forEach((mention) => {
        if (mention.isAside === true || !isKept(mention, group)) return;
        const before = known.get(mention.id);
        if (before === undefined || mention.dress !== '') known.set(mention.id, mention);
      });
    });
  };
  visit(text.items, undefined);
  /** What a node is written with, where no mention of it is left: that of one that goes. */
  const lastDress = new Map(
    all
      .flatMap((item) => (item.kind === 'chain' ? item.lists.flat() : []))
      .filter(({ dress, wears }) => dress !== '' || wears !== '')
      .map((mention) => [mention.id, mention]),
  );
  const isRedressed = (id: string): boolean => {
    const [before, after] = [was.nodes.get(id), now.nodes.get(id)];
    return (
      after !== undefined &&
      (before?.label !== after.label ||
        before.shape !== after.shape ||
        before.flipped !== after.flipped)
    );
  };
  const freshDress = (id: string): string => {
    const node = now.nodes.get(id);
    if (node === undefined) return '';
    const old = lastDress.get(id);
    if (old !== undefined && !isRedressed(id)) return `${old.dress}${old.wears}`;
    if (old === undefined && node.label === id && node.shape === 'rectangle') return '';
    return `${dressed(node, was.nodes.get(id), old)}${old?.wears ?? ''}`;
  };
  now.nodes.forEach((node, id) => {
    const mention = known.get(id);
    if (mention === undefined) return;
    if (isRedressed(id)) dresses.set(mention, dressed(node, was.nodes.get(id), mention));
    // What said it goes with a line that goes
    else if (mention.dress === '' && lastDress.has(id)) {
      const old = lastDress.get(id);
      if (old !== undefined) dresses.set(mention, old.dress);
    }
  });

  /** Those that a line at the end of the text will name: a new one, or one that goes elsewhere now. */
  const joined = new Set(
    [...now.edges].flatMap(([key, { from, to }]) => {
      const before = was.edges.get(key);
      return before?.from === from && before.to === to ? [] : [from, to];
    }),
  );
  const edges: string[] = [];
  const laid = new Set<string>();
  const named = new Set<string>();
  const mentioned = (id: string, group: string | undefined): void => {
    named.add(id);
    named.add(`${group ?? ''} ${id}`);
  };
  const wrote = (mention: Mention, group: string | undefined): string => {
    mentioned(mention.id, group);
    return `${mention.id}${dresses.get(mention) ?? mention.dress}${mention.wears}`;
  };
  const lay = (key: string): void => {
    edges.push(key);
    laid.add(key);
  };
  return {
    was,
    now,
    all,
    numbers,
    linesBefore,
    isHere,
    isKnown,
    isKept,
    hasMoved,
    nowGroup,
    dressOf: (mention: Mention): string => dresses.get(mention) ?? mention.dress,
    isRedressed: (mention: Mention): boolean => dresses.has(mention),
    /** Whether a mention that stays says what the node looks like. */
    isTold: (id: string): boolean => known.has(id),
    freshDress,
    /** The lines in the order that they are written in. */
    edges,
    isLaid: (key: string): boolean => laid.has(key),
    lay,
    /** Whether something is named already, anywhere or in this group. */
    isNamed: (id: string, group?: string): boolean =>
      named.has(group === undefined ? id : `${group} ${id}`),
    joined,
    mentioned,
    wrote,
  };
}
