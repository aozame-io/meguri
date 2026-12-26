/** Reads a plain list: what is indented comes from what stands above it, and `a -> b` joins two. */
import type { Sketch, SketchEdge, SketchNode } from './sketch';

const BULLET = /^(?:[-*+•]|\d+[.)])\s+/u;
/** Signs that only texts of other kinds have. One of those with a mistake in it is no list. */
const OTHER = /-->|---|==>|-\.->|[{}]|^\s*(?:%%|@start|<)/u;
const JOIN = /\s*->\s*/u;

type Entry = { readonly depth: number; readonly text: string; readonly isBulleted: boolean };
const entriesIn = (text: string): Entry[] =>
  text
    .replaceAll('\t', '    ')
    .split('\n')
    .filter((line) => line.trim() !== '')
    .map((line) => {
      const own = line.trim();
      const isBulleted = BULLET.test(own);
      return {
        depth: line.length - line.trimStart().length,
        text: own.replace(BULLET, ''),
        isBulleted,
      };
    });

/** Whether it is one: every line joins two, or there are bullets or steps in it. */
export function isPlainList(text: string): boolean {
  const entries = entriesIn(text);
  if (entries.length === 0 || text.split('\n').some((line) => OTHER.test(line))) return false;
  if (entries.every((entry) => JOIN.test(entry.text))) return true;
  return (
    entries.length > 1 &&
    (entries.every(({ isBulleted }) => isBulleted) ||
      (entries[0]?.depth === 0 && entries.some(({ depth }) => depth > 0)))
  );
}

export function readPlainList(text: string): Sketch {
  const nodes: SketchNode[] = [];
  const edges: SketchEdge[] = [];
  const add = (id: string, label: string): string => {
    if (nodes.every((node) => node.id !== id))
      nodes.push({ id, label, shape: 'rectangle', group: undefined });
    return id;
  };
  const join = (from: string, to: string, label = '', end = 'classic'): void => {
    edges.push({ from, to, label, start: 'none', end });
  };
  /** The lines that what comes next can lie under. */
  let above: readonly { depth: number; id: string }[] = [];
  entriesIn(text).forEach((entry, i) => {
    const parts = entry.text.split(JOIN).filter((part) => part !== '');
    if (JOIN.test(entry.text)) {
      // `a -> what it says -> b`, as diagrams.net has it
      const [from, second, third] = parts;
      const to = third ?? second;
      if (from === undefined) return;
      add(from, from);
      if (to !== undefined) join(from, add(to, to), third === undefined ? '' : second);
      return;
    }
    // The same words can stand in two places of a list
    const id = `${String(i)} ${entry.text}`;
    above = above.filter(({ depth }) => depth < entry.depth);
    add(id, entry.text);
    const parent = above.at(-1);
    if (parent !== undefined) join(parent.id, id, '', 'none');
    above = [...above, { depth: entry.depth, id }];
  });
  return {
    nodes,
    edges,
    groups: [],
    direction: edges.some(({ end }) => end === 'none') ? 'right' : 'down',
  };
}
