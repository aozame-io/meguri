/** The shapes and lines that a sketch stands for, each in a place that the lines give it. */
import { NO_THING, type ThingId } from '../brands';
import type { Box, Point } from '../canvas/geometry';
import { guessed, type Measure } from '../draw/text';
import { ROW_STACK } from '../editor/newShapes';
import { newLine, newShape } from '../file/fresh';
import { flowDown } from '../layout/layered';
import { arrowOf } from '../looks';
import {
  endAt,
  NO_ARROW,
  richOf,
  TEXT_LOOK,
  type Arrow,
  type End,
  type Line,
  type Shape,
  type Thing,
  type TextLook,
} from '../model';
import type { Statement } from '../more/kind';
import { lanesOf } from './lanes';
import { breaksIn } from './lines';
import { looked, written } from './looked';
import { portsOf } from './ports';
import { roomOf, ROW, RULE, sizeOf, titleHeight, type Size } from './sizes';
import type { Direction, Sketch, SketchEdge, SketchLook, SketchNode } from './sketch';

/** Around what lies in a group. */
const PAD = 20;
const TITLE = 30;
/** The room for lines that go against the flow. */
const BACK = 30;
const BIG_HEAD = 12;

type Placing = { readonly boxes: ReadonlyMap<string, Box>; readonly size: Size };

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
            width: Math.ceil(Math.max(width + 2 * PAD, title + 20)),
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
    lanesOf(sketch, measure, TITLE).forEach((box, id) => {
      boxes.set(id, box);
    });
    const all = sketch.groups.flatMap(({ id }) => boxes.get(id) ?? []);
    return {
      width: Math.max(...all.map(({ x, width }) => x + width)),
      height: Math.max(...all.map(({ height }) => height)),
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

/** A title with rows below it, as a class of the list of shapes has them. */
function tableOf(node: SketchNode, parent: ThingId, box: Box): Shape[] {
  const title = titleHeight(node.label);
  const lane = looked(newShape('swimlane', parent, box), node.look);
  const rows: Shape[] = [];
  let y = title;
  (node.rows ?? []).forEach((block, i) => {
    if (i > 0) {
      const rule = newShape('line', lane.id, { x: 0, y, width: box.width, height: RULE });
      rows.push({ ...rule, look: { ...rule.look, strokeWidth: 1 } });
      y += RULE;
    }
    block.forEach((row) => {
      const text = newShape('text', lane.id, { x: 0, y, width: box.width, height: ROW });
      const inset = { ...text.textLook.inset, left: 6 };
      const one = written(text, row, { align: 'left', inset });
      rows.push(node.areColumns === true ? { ...one, sizing: { width: 'fill' } } : one);
      y += ROW;
    });
  });
  const named = written(lane, node.label);
  const stacked = { stack: ROW_STACK, sizing: { height: 'content' } } as const;
  const isStacked = node.areColumns === true && rows.length > 0;
  return [
    { ...named, params: { ...lane.params, startSize: title }, ...(isStacked ? stacked : {}) },
    ...rows,
  ];
}

/** Names of a sketch for what is another form in a certain look or size. */
const FORMS: Readonly<Record<string, string>> = {
  circle: 'ellipse',
  roundedRectangle: 'rectangle',
};
export function shapesOf(node: SketchNode, parent: ThingId, box: Box): Shape[] {
  if (node.rows !== undefined) return tableOf(node, parent, box);
  const form = FORMS[node.shape] ?? node.shape;
  const below = node.isSmall === true ? ({ beside: { x: 0, y: 1 }, valign: 'top' } as const) : {};
  const shape = written(newShape(form, parent, box), node.label, below);
  const note: SketchLook = node.shape === 'note' ? { fill: '#fff9c4' } : {};
  const made = looked(shape, { ...note, ...node.look });
  const rounded = node.shape === 'roundedRectangle' || made.look.rounded;
  return [{ ...made, look: { ...made.look, rounded }, flipX: node.flipped === true }];
}

/** A text near one end of a line, which moves with it. */
function endText(line: Line, text: string | undefined, along: number): Shape[] {
  if (text === undefined || text === '') return [];
  const shape = newShape('text', line.id, { x: 0, y: 0, width: 0, height: 0 });
  const look: Partial<TextLook> = { size: 11, wraps: false, back: '#ffffff' };
  return [{ ...written(shape, text, look), placed: { x: along, y: 0 } }];
}
const arrow = (key: string): Arrow => {
  const head = arrowOf(key, NO_ARROW);
  return key === 'none' || key === 'classic' ? head : { ...head, size: BIG_HEAD };
};
/** A line between rows leaves a table on its left or right, where the row is. */
export const BETWEEN_ROWS = { leans: 'across' } as const;
export function linesOf(
  edge: SketchEdge,
  { layer, route }: Home,
  ends: readonly [End, End],
): Thing[] {
  const [from, to] = ends;
  const line = looked(newLine(layer, from, to, route), edge.look);
  const isInRows = edge.fromRow !== undefined || edge.toRow !== undefined;
  const made: Line = {
    ...line,
    ...(isInRows ? BETWEEN_ROWS : {}),
    ...(edge.data === undefined ? {} : { data: edge.data }),
    text: richOf(edge.label),
    start: arrow(edge.start),
    end: arrow(edge.end),
  };
  return [made, ...endText(made, edge.startLabel, -0.7), ...endText(made, edge.endLabel, 0.7)];
}

type Hears = (all: readonly Statement[], names?: ReadonlyMap<string, string>) => void;
export type Home = {
  readonly layer: ThingId;
  readonly route: Line['route'];
  /** How wide a text is. Left out, it is guessed, as on a server. */
  readonly measure?: Measure | undefined;
  /** Is told what the text calls a shape, by the id of that. */
  readonly name?: ((id: ThingId, key: string) => void) | undefined;
  /** Is told which step of a sequence diagram a thing is: `message 0` is the first message. */
  readonly mark?: ((id: ThingId, mark: string) => void) | undefined;
  /** Is told which words of the text each thing comes from, for the kinds of Mermaid in `more`. */
  readonly says?: Hears | undefined;
  /** Is told which line of the text one on the page is, by its number among them. */
  readonly nameLine?: ((id: ThingId, number: number) => void) | undefined;
};
/** Shapes and lines for a layer, with the corner of all together at its beginning. */
export function thingsOf(sketch: Sketch, home: Home): Thing[] {
  const { layer, measure = guessed } = home;
  const { boxes } = placing(sketch, measure)();
  const things: Thing[] = [];
  /** The ids on the page: those of the text may be there twice when it is put in twice. */
  const ids = new Map<string, ThingId>();
  const rows = new Map<string, readonly ThingId[]>();
  const endIn = (id: string, own: ThingId, row: number | undefined, at: Point | undefined): End => {
    const inner = row === undefined ? undefined : rows.get(id)?.[row];
    return inner === undefined ? endAt(own, at) : endAt(inner);
  };
  const boxOf = (id: string): Box => boxes.get(id) ?? { x: 0, y: 0, width: 80, height: 40 };
  // Groups come before what lies in them, as the text opens them first
  sketch.groups.forEach((group) => {
    const parent = ids.get(group.group ?? '') ?? layer;
    const lane = looked(newShape('swimlane', parent, boxOf(group.id)), group.look);
    const shape = written(lane, group.label);
    ids.set(group.id, shape.id);
    home.name?.(shape.id, group.id);
    things.push({ ...shape, params: { ...shape.params, startSize: TITLE } });
  });
  sketch.nodes.forEach((node) => {
    const shapes = shapesOf(node, ids.get(node.group ?? '') ?? layer, boxOf(node.id));
    ids.set(node.id, shapes[0]?.id ?? NO_THING);
    home.name?.(shapes[0]?.id ?? NO_THING, node.id);
    things.push(...shapes);
    const own = shapes.slice(1).flatMap(({ id, shape }) => (shape === 'text' ? [id] : []));
    rows.set(node.id, own);
    node.rowNames?.forEach((name, i) => {
      home.name?.(own[i] ?? NO_THING, name);
    });
  });
  const ports = portsOf(
    sketch,
    boxes,
    new Map(
      sketch.nodes
        .filter(({ isSmall }) => isSmall === true)
        .map((node) => [node.id, roomOf(node, measure).height]),
    ),
  );
  sketch.edges.forEach((edge, i) => {
    const at = ports.get(edge);
    const [from, to] = [ids.get(edge.from), ids.get(edge.to)];
    if (edge.hidden === true || from === undefined || to === undefined) return;
    const lines = linesOf(edge, home, [
      endIn(edge.from, from, edge.fromRow, at?.from),
      endIn(edge.to, to, edge.toRow, at?.to),
    ]);
    home.nameLine?.(lines[0]?.id ?? NO_THING, i);
    things.push(...lines);
  });
  return things;
}
