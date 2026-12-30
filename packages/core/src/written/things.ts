/** The shapes and lines that a sketch stands for, each in a place that the lines give it. */
import { NO_THING, type ThingId } from '../brands';
import type { Box, Point } from '../canvas/geometry';
import { guessed, type Measure } from '../draw/text';
import { ROW_STACK } from '../editor/newShapes';
import { newLine, newShape } from '../file/fresh';
import { parted } from '../lines/parting';
import { arrowOf } from '../looks';
import {
  endAt,
  newPage,
  NO_ARROW,
  richOf,
  type Arrow,
  type End,
  type Line,
  type Shape,
  type Thing,
  type TextLook,
} from '../model';
import type { Statement } from '../more/kind';
import { looked, written } from './looked';
import { goesAcross, placing, TITLE } from './placing';
import { portsOf } from './ports';
import { roomOf, ROW, RULE, titleHeight } from './sizes';
import type { Sketch, SketchEdge, SketchLook, SketchNode } from './sketch';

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
const BIG_HEAD = 12;
const arrow = (key: string): Arrow => {
  const head = arrowOf(key, NO_ARROW);
  return key === 'none' || key === 'classic' ? head : { ...head, size: BIG_HEAD };
};
/** A line between rows leaves a table on its left or right, where the row is. */
export const BETWEEN_ROWS = { leans: 'across' } as const;
/** Within one table it goes out and comes back on the same side. */
export const WITHIN_ROWS = { leans: 'entity' } as const;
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
    ...(isInRows ? (edge.from === edge.to ? WITHIN_ROWS : BETWEEN_ROWS) : {}),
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
  /** Whether the title above all is left out: what writes the text looks after that by itself. */
  readonly isUntitled?: boolean | undefined;
};
/** Shapes and lines for a layer, with the corner of all together at its beginning, and the lines apart from each other. */
export function thingsOf(sketch: Sketch, home: Home): Thing[] {
  const page = newPage('');
  const layers = page.things.map((layer) => ({ ...layer, id: home.layer }));
  const things = [...layers, ...laidThings(sketch, home)];
  return parted({ ...page, things }).things.slice(layers.length);
}
function laidThings(sketch: Sketch, home: Home): Thing[] {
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
    const sideways = sketch.hasLanes === true && goesAcross(sketch);
    const shape = written(lane, group.label, sideways ? { sideways } : {});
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
