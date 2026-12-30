/** The places that the lines of a sketch give to its nodes and groups. */
import type { Box } from '../canvas/geometry';
import type { Measure } from '../draw/text';
import { flowDown } from '../layout/layered';
import { TEXT_LOOK } from '../model';
import { lanesOf } from './lanes';
import { breaksIn } from './lines';
import { BESIDE_TITLE, roomOf, sizeOf, type Size } from './sizes';
import type { Direction, Sketch, SketchEdge } from './sketch';

/** Around what lies in a group: more than a line goes straight before it turns, which would else run along the edge. */
const PAD = 30;
export const TITLE = 30;
/** The room for lines that go against the flow. */
const BACK = 30;
type Placing = { readonly boxes: ReadonlyMap<string, Box>; readonly size: Size };

export const goesAcross = ({ direction }: Sketch): boolean =>
  direction === 'right' || direction === 'left';
const lyingDown = ({ width, height }: Size): Size => ({ width: height, height: width });

/** Lays out what is directly in one group, and before that what lies in the groups in it. */
export function placing(sketch: Sketch, measure: Measure) {
  const homes = new Map(
    [...sketch.nodes, ...sketch.groups].map(({ id, group }) => [id, group] as const),
  );
  /** What stands for a thing within a group: itself, or the group in between that it lies in. */
  const seenIn = (id: string, group: string | undefined): string | undefined => {
    let one: string | undefined = id;
    // oxlint-disable-next-line no-restricted-syntax -- goes up from group to group
    while (one !== undefined && homes.get(one) !== group) one = homes.get(one);
    return one;
  };
  const boxes = new Map<string, Box>();

  const lay = (group: string | undefined, before: Direction): Size => {
    const direction =
      group === undefined
        ? sketch.direction
        : (sketch.groups.find(({ id }) => id === group)?.direction ?? before);
    const inner = [
      ...sketch.groups
        .filter((one) => one.group === group)
        .map(({ id, label }) => {
          const { width, height } = lay(id, direction);
          const title = measure(label, { ...TEXT_LOOK, bold: true });
          return {
            id,
            width: Math.ceil(Math.max(width + 2 * PAD, title + BESIDE_TITLE)),
            height: height + TITLE + 2 * PAD,
          };
        }),
      ...sketch.nodes
        .filter((one) => one.group === group)
        .map((node) => {
          const { width, height } = roomOf(node, measure);
          return { id: node.id, width, height };
        }),
    ];
    const numbers = new Map(inner.map(({ id }, i) => [id, i]));
    const isAcross = direction === 'right' || direction === 'left';
    let between = sketch.between ?? 50;
    const edges = sketch.edges.flatMap((edge): [number, number][] => {
      const from = numbers.get(seenIn(edge.from, group) ?? '');
      const to = numbers.get(seenIn(edge.to, group) ?? '');
      if (from === undefined || to === undefined || from === to) return [];
      between = Math.max(between, roomFor(edge, isAcross, measure));
      return [edge.isBack === true ? [to, from] : [from, to]];
    });
    const nodes = isAcross ? inner.map(lyingDown) : inner;
    const middles = flowDown({ nodes, edges, between }).map(({ x, y }) =>
      isAcross ? { x: y, y: x } : { x, y },
    );
    const corners = middles.map(({ x, y }, i) => ({
      x: x - (inner[i]?.width ?? 0) / 2,
      y: y - (inner[i]?.height ?? 0) / 2,
    }));
    const [left, top] = [
      Math.min(...corners.map(({ x }) => x)),
      Math.min(...corners.map(({ y }) => y)),
    ];
    const whole = {
      width: Math.max(0, ...corners.map(({ x }, i) => x - left + (inner[i]?.width ?? 0))),
      height: Math.max(0, ...corners.map(({ y }, i) => y - top + (inner[i]?.height ?? 0))),
    };
    const by = group === undefined ? { x: 0, y: 0 } : { x: PAD, y: TITLE + PAD };
    inner.forEach(({ id, width, height }, i) => {
      let { x = 0, y = 0 } = corners[i] ?? {};
      [x, y] = [x - left, y - top];
      if (direction === 'left') x = whole.width - x - width;
      if (direction === 'up') y = whole.height - y - height;
      boxes.set(id, { x: Math.round(x + by.x), y: Math.round(y + by.y), width, height });
    });
    // A line that goes back does so beside the others
    const along = isAcross ? ('x' as const) : ('y' as const);
    const isBack = edges.some(([a, b]) => (middles[a]?.[along] ?? 0) > (middles[b]?.[along] ?? 0));
    if (!isBack) return whole;
    return isAcross
      ? { ...whole, height: whole.height + BACK }
      : { ...whole, width: whole.width + BACK };
  };
  const inLanes = (): Size => {
    const between =
      sketch.between ??
      Math.max(50, ...sketch.edges.map((edge) => roomFor(edge, goesAcross(sketch), measure)));
    lanesOf({ ...sketch, between }, measure, TITLE).forEach((box, id) => {
      boxes.set(id, box);
    });
    const all = [...sketch.groups, ...sketch.nodes]
      .filter(({ group }) => group === undefined)
      .flatMap(({ id }) => boxes.get(id) ?? []);
    return {
      width: Math.max(...all.map(({ x, width }) => x + width)),
      height: Math.max(...all.map(({ y, height }) => y + height)),
    };
  };
  return (): Placing => {
    const size = sketch.hasLanes === true ? inLanes() : lay(undefined, sketch.direction);
    sketch.nodes.forEach((node) => {
      const room = boxes.get(node.id);
      if (node.isSmall !== true || room === undefined) return;
      const own = sizeOf(node, measure);
      boxes.set(node.id, { ...room, ...own, x: Math.round(room.x + (room.width - own.width) / 2) });
    });
    return { size, boxes };
  };
}
/** How far apart two rows have to be, so that what is written on the line between them can be read. */
function roomFor(edge: SketchEdge, isAcross: boolean, measure: Measure): number {
  const wide = (text = ''): number =>
    Math.max(...text.split('\n').map((line) => measure(line, { ...TEXT_LOOK, size: 11 })));
  const ends = [edge.startLabel, edge.endLabel];
  const hasBig = [edge.start, edge.end].some((head) => head !== 'none' && head !== 'classic');
  const heads = hasBig ? 40 : 20;
  if (isAcross) return wide(edge.label) + ends.reduce((sum, end) => sum + wide(end), 0) + 2 * heads;
  return edge.label === '' && ends.every((end) => end === undefined)
    ? 30 + heads
    : 14 * (breaksIn(edge.label) + 1) + 40 + heads;
}
