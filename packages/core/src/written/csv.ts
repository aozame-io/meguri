/** The shapes and lines that a table with commas stands for, each in its place. */
import { NO_THING, type ThingId } from '../brands';
import type { Point } from '../canvas/geometry';
import { guessed } from '../draw/text';
import { readCell } from '../file/readCell';
import { el } from '../file/xml';
import { newId } from '../id';
import { organic } from '../layout/organic';
import { circle } from '../layout/round';
import { chart, treeDown, treeRight } from '../layout/trees';
import { endAt, plain, type End, type Line, type Shape, type Thing } from '../model';
import { filled, finder, listOf, shapesOf, sizesOf, withHtml } from './csvShapes';
import type { Connection, Csv } from './csvText';
import { placing } from './placing';
import { portsOf } from './ports';
import type { Size } from './sizes';
import type { Direction, SketchEdge, SketchGroup, SketchNode } from './sketch';
import type { Home } from './things';

type Tree = 'tree' | 'treeRight' | 'chart';
type Flow = Extract<Direction, 'down' | 'right'>;
type Layout = Flow | Tree | 'organic' | 'circle' | 'none';
function layoutOf({ said }: Csv): Layout {
  const name = (said('layout') ?? 'auto').toLowerCase();
  if (name === 'none' && said('left') !== undefined && said('top') !== undefined) return 'none';
  if (name.includes('organic')) return 'organic';
  if (name.includes('circle')) return 'circle';
  if (name.includes('orgchart')) return 'chart';
  if (name.includes('tree')) return name.startsWith('horizontal') ? 'treeRight' : 'tree';
  return name.startsWith('horizontal') ? 'right' : 'down';
}

type Joined = {
  readonly from: number;
  readonly to: number;
  readonly label: string;
  readonly by: Connection;
};
function joinsOf(csv: Csv): Joined[] {
  const values = csv.named('vars');
  return csv.connections.flatMap((by) => {
    const find = finder({ ...csv, columns: [] }, [by.to]);
    return csv.rows.flatMap((row, i) =>
      listOf(row.get(by.from)).flatMap((name): Joined[] => {
        const other = find(name);
        if (other === undefined) return [];
        const parts = [
          row.get(by.fromLabel ?? ''),
          filled(by.label, row, values),
          csv.rows[other]?.get(by.toLabel ?? ''),
        ];
        const label = parts.filter((part) => part !== undefined && part !== '').join(' ');
        const [from, to] = by.invert ? [other, i] : [i, other];
        return [{ from, to, label, by }];
      }),
    );
  });
}

type Way = { readonly layer: ThingId; readonly route: Line['route'] | undefined };
function lineOf({ label, by }: Joined, { from, to }: { from: End; to: End }, way: Way): Line {
  const cell = el('mxCell', { style: withHtml(by.style), edge: '1', value: label }, [
    el('mxGeometry', { relative: '1', as: 'geometry' }),
  ]);
  const line = readCell({ cell, around: undefined });
  if (line.kind !== 'line') throw new TypeError('not a line');
  return {
    ...line,
    id: newId(),
    parent: way.layer,
    route: way.route ?? line.route,
    from: { ...from, at: line.from.at ?? from.at },
    to: { ...to, at: line.to.at ?? to.at },
  };
}
/** What a row is called in the sketch. */
const idOf = (row: number): string => `r${String(row)}`;

/** Shapes and lines for a layer, with the corner of all together at its beginning. */
export function csvThings(csv: Csv, home: Home): Thing[] {
  const { layer, route, measure = guessed } = home;
  const { shapes, parents, holders } = shapesOf(csv, layer);
  const joins = joinsOf(csv);
  const layout = holders.size > 0 && layoutOf(csv) !== 'right' ? 'down' : layoutOf(csv);
  const sizes = shapes.map((shape, i) => sizesOf(shape, csv.rows[i] ?? new Map(), csv, measure));
  const idIn = (row: number): ThingId => shapes[row]?.id ?? NO_THING;

  const nodes: SketchNode[] = [];
  const groups: SketchGroup[] = [];
  shapes.forEach((shape, i) => {
    const common = {
      id: idOf(i),
      label: plain(shape.text),
      group: parents[i] === undefined ? undefined : idOf(parents[i]),
    };
    if (holders.has(i)) groups.push(common);
    else nodes.push({ ...common, shape: shape.shape, size: sizes[i]?.room });
  });
  const edges = joins.map(({ from, to, label }): SketchEdge => ({
    from: idOf(from),
    to: idOf(to),
    label,
    start: 'none',
    end: 'classic',
  }));
  const isFlow = layout === 'down' || layout === 'right';
  const space = Number(csv.said('levelspacing'));
  const sketch = {
    nodes,
    groups,
    edges,
    direction: layout === 'right' ? ('right' as const) : ('down' as const),
    between: space > 0 ? Math.min(space, 1000) : undefined,
  };
  const { boxes } = placing(sketch, measure)();
  const ports = isFlow ? portsOf(sketch, boxes) : new Map<SketchEdge, never>();

  const rooms = sizes.map(({ room }) => room);
  const centers = isFlow ? undefined : placesOf(layout, rooms, joins, csv);
  const placed = shapes.map((shape, i) => {
    const slot = boxes.get(idOf(i)) ?? { x: 0, y: 0, width: 0, height: 0 };
    if (holders.has(i)) return at(shape, slot, slot);
    const { size, room } = sizes[i] ?? { size: slot, room: slot };
    const corner = centers?.[i] ?? slot;
    const middle = {
      x: corner.x + (room.width - size.width) / 2,
      y: corner.y + (room.height - size.height) / 2,
    };
    return at(shape, middle, size);
  });

  const lines = joins.map((joined, i) => {
    const edge = edges[i];
    const port = edge === undefined ? undefined : ports.get(edge);
    const ends = {
      from: endAt(idIn(joined.from), port?.from),
      to: endAt(idIn(joined.to), port?.to),
    };
    // Where there is no flow, a line goes straight if its style says nothing else
    return lineOf(joined, ends, {
      layer,
      route: layout === 'none' || layout === 'circle' || layout === 'organic' ? undefined : route,
    });
  });
  return [...placed, ...lines];
}
const at = (shape: Shape, { x, y }: Point, { width, height }: Size): Shape => ({
  ...shape,
  box: { x: Math.round(x), y: Math.round(y), width, height },
});

const number = (value: string | undefined): number =>
  Math.max(-1e6, Math.min(1e6, Number(value) || 0));

const FREE = { circle, organic, chart, tree: treeDown, treeRight } as const;
/** The corner of the room of each shape, where there is no flow. */
function placesOf(
  layout: Exclude<Layout, Flow>,
  rooms: readonly Size[],
  joins: readonly Joined[],
  { rows, said }: Csv,
): Point[] {
  if (layout === 'none') {
    const [left, top] = [said('left') ?? '', said('top') ?? ''];
    return rows.map((row) => ({ x: number(row.get(left)), y: number(row.get(top)) }));
  }
  const edges = joins.map(({ from, to }) => [from, to] as const);
  const middles = FREE[layout]({ nodes: rooms, edges });
  const corners = middles.map(({ x, y }, i) => ({
    x: x - (rooms[i]?.width ?? 0) / 2,
    y: y - (rooms[i]?.height ?? 0) / 2,
  }));
  const [left, top] = [
    Math.min(...corners.map(({ x }) => x)),
    Math.min(...corners.map(({ y }) => y)),
  ];
  return corners.map(({ x, y }) => ({ x: x - left, y: y - top }));
}
