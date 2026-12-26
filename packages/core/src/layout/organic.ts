/** Things that are joined pull each other, and all push each other away, until they are at rest: groups show by themselves. The program in Rust does the sums. */
import { calculated } from '../engine/engine';
import { apart } from './apart';
import { GAP, inParts, neighborsIn, walkFrom, type Graph, type Places } from './graph';

function atRest(graph: Graph): Places {
  const { nodes, edges, gap = GAP } = graph;
  const sizes = nodes.map(({ width, height }) => Math.hypot(width, height));
  /** How far apart two are at rest that are joined. */
  const rest = sizes.reduce((sum, size) => sum + size, 0) / nodes.length + gap * 1.5;
  // From the middle outwards, near to what each is joined with. The same drawing always gives the same places
  const start: Places = [];
  walkFrom([0], neighborsIn(graph)).order.forEach((node, i) => {
    const radius = rest * 0.6 * Math.sqrt(i);
    start[node] = { x: radius * Math.cos(i * 2.4), y: radius * Math.sin(i * 2.4) };
  });
  const found = calculated('organic', [
    rest,
    nodes.length,
    edges.length,
    ...start.flatMap(({ x, y }) => [x, y]),
    ...edges.flat(),
  ]);
  // Without the program they stay where they start
  const places =
    found === undefined
      ? start
      : nodes.map((_, i) => ({ x: found[2 * i] ?? 0, y: found[2 * i + 1] ?? 0 }));
  return apart(nodes, places, gap / 2);
}

export const organic = (graph: Graph): Places => inParts(graph, atRest);
