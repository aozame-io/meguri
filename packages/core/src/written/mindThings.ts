/** The shapes and lines of a mind map: the first thing in the middle, and what comes from it on both sides or below it. */
import { NO_THING, type ThingId } from '../brands';
import type { Box } from '../canvas/geometry';
import { guessed } from '../draw/text';
import { treeEnds } from '../editor/treeEnds';
import { GAP } from '../layout/graph';
import { chart, mindMap } from '../layout/trees';
import { endAt, type Thing } from '../model';
import { PLAIN, type Idea } from './mindmap';
import { sizeOf } from './sizes';
import type { SketchLook, SketchNode } from './sketch';
import { linesOf, shapesOf, type Home } from './things';

const MIDDLE: SketchLook = { fill: '#fbf3c0', stroke: '#8a6d00' };
/** For what comes from the middle, one after the other. */
const COLORS: readonly SketchLook[] = [
  { fill: '#d6e8fb', stroke: '#1f5fbf' },
  { fill: '#d8f0dc', stroke: '#1e7a3c' },
  { fill: '#fdeccf', stroke: '#b45f06' },
  { fill: '#e6defa', stroke: '#6b3fc4' },
  { fill: '#fadcdf', stroke: '#c0303d' },
];

const curved = (thing: Thing): Thing =>
  thing.kind === 'line' ? { ...thing, curved: true } : thing;

export type IdeaShape = Pick<Idea, 'key' | 'label' | 'shape' | 'parent'> & {
  readonly look?: SketchLook | undefined;
};
const LAYOUTS = { mind: mindMap, chart };

/** With `chart` all of it stands below the first one, with straight lines. */
export function ideaThings(
  ideas: readonly IdeaShape[],
  home: Home,
  layout: keyof typeof LAYOUTS = 'mind',
): Thing[] {
  const { layer, measure = guessed } = home;
  const nodes = ideas.map(({ key, label, shape }): SketchNode => ({
    id: key,
    label,
    shape,
    group: undefined,
  }));
  const sizes = nodes.map((node) => sizeOf(node, measure));
  const edges = ideas.flatMap(({ parent }, i) =>
    parent === undefined ? [] : [[parent, i] as const],
  );
  const middles = LAYOUTS[layout]({ nodes: sizes, edges, gap: GAP / 2 });
  const cornerOf = (axis: 'x' | 'y', side: 'width' | 'height'): number[] => {
    const all = sizes.map((size, i) => (middles[i]?.[axis] ?? 0) - size[side] / 2);
    const first = Math.min(...all);
    return all.map((one) => Math.round(one - first));
  };
  const [lefts, tops] = [cornerOf('x', 'width'), cornerOf('y', 'height')];
  const boxes = sizes.map(({ width, height }, i): Box => ({
    x: lefts[i] ?? 0,
    y: tops[i] ?? 0,
    width,
    height,
  }));

  const looks: SketchLook[] = [];
  let branches = 0;
  ideas.forEach(({ parent }) => {
    const color = COLORS[branches % COLORS.length] ?? MIDDLE;
    const isFirst = parent !== undefined && ideas[parent]?.parent === undefined;
    if (isFirst) branches += 1;
    if (parent === undefined || isFirst)
      looks.push(parent === undefined ? MIDDLE : { ...color, strokeWidth: 1 });
    else looks.push({ fill: '#ffffff', stroke: looks[parent]?.stroke });
  });
  const shapes = boxes.map((box, i) => {
    const { key = '', label = '', shape = PLAIN, look } = ideas[i] ?? {};
    const node = { id: key, label, shape, group: undefined, look: { ...looks[i], ...look } };
    return shapesOf(node, layer, box);
  });
  const idOf = (i: number): ThingId => shapes[i]?.[0]?.id ?? NO_THING;
  ideas.forEach(({ key }, i) => {
    home.name?.(idOf(i), key);
  });
  const lines = edges.flatMap(([from, to], i) => {
    const [a, b] = [boxes[from], boxes[to]];
    const [out, into] = (a && b && treeEnds(layout, GAP / 2, a, b)) ?? [];
    const look = { stroke: looks[to]?.stroke, strokeWidth: 2 };
    const edge = { from: '', to: '', label: '', start: 'none', end: 'none', look };
    const ends = [endAt(idOf(from), out), endAt(idOf(to), into)] as const;
    const straight = linesOf(edge, { ...home, route: 'orthogonal' }, ends);
    const made = layout === 'mind' ? straight.map(curved) : straight;
    home.nameLine?.(made[0]?.id ?? NO_THING, i);
    return made;
  });
  return [...shapes.flat(), ...lines];
}
