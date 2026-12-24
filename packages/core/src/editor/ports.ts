/** The places of a shape that a line can be fixed to, and what a line that is being drawn would end at. */
import { distance, type Point } from '../canvas/geometry';
import { pointOnGrid } from '../canvas/grid';
import { mark, type Mark } from '../canvas/marks';
import { toScreen, type View } from '../canvas/view';
import type { Scene } from '../draw/scene';
import { fixedOn } from '../lines/edge';
import { endAt, endOn, type End } from '../model';
import type { Placed } from '../shapes/place';
import { headOf } from '../shapes/umlForms';
import { shapeAt } from './picking';

const MIDDLES: readonly Point[] = [
  { x: 0.5, y: 0 },
  { x: 1, y: 0.5 },
  { x: 0.5, y: 1 },
  { x: 0, y: 0.5 },
];
const QUARTERS = [0.25, 0.75];
const ON_WIDTH: readonly Point[] = [0, 1].flatMap((y) => QUARTERS.map((x) => ({ x, y })));
const ON_HEIGHT: readonly Point[] = [0, 1].flatMap((x) => QUARTERS.map((y) => ({ x, y })));
/** A side has places beside its middle from this length on the screen on: on a shorter one they are too near each other. */
const ROOM = 96;

/** The places of the shape itself, or else those of every shape: the middles of its sides, and halfway from there. */
export function portsOf(placed: Placed, scale: number): { part: Point; point: Point }[] {
  const { box, shape } = placed;
  const parts = shape.ports ?? [
    ...MIDDLES,
    ...(box.width * scale < ROOM ? [] : ON_WIDTH),
    ...(box.height * scale < ROOM ? [] : ON_HEIGHT),
  ];
  return parts.map((part) => ({ part, point: fixedOn(placed, part) }));
}
export const portMarks = (placed: Placed, view: View): Mark[] =>
  portsOf(placed, view.scale).map(({ point }) => {
    const { x, y } = toScreen(view, point);
    return mark('circle', { cx: x, cy: y, r: 4, 'data-part': 'port' });
  });
/** Those that somebody chose for the shape are seen while it is chosen. */
export const ownPorts = (placed: Placed | undefined, view: View): Mark[] =>
  placed?.shape.ports === undefined ? [] : portMarks(placed, view);

/** On a lifeline the height of a message says when it is sent, so it stays where it was let go. */
function heightOn({ shape, box, rotation }: Placed, { y }: Point): Point | undefined {
  if (shape.shape !== 'umlLifeline' || rotation !== 0) return undefined;
  const down = y - box.y;
  return down > headOf(box.height, shape.params) && down < box.height
    ? { x: 0.5, y: down / box.height }
    : undefined;
}

export type Aim = {
  readonly end: End;
  /** The shape that the line would end at. */
  readonly over: Placed | undefined;
};
/**
 * What a point of the sheet means as the end of a line: a fixed place of a shape when it is `near` one,
 * the shape itself anywhere else on it, and a free point beside it.
 */
export function aimAt(
  scene: Scene,
  point: Point,
  {
    near,
    grid,
    scale,
    without,
  }: { near: number; grid: number; scale: number; without?: string | undefined },
): Aim {
  const over = shapeAt(scene, point, without);
  if (over === undefined) return { end: endOn(pointOnGrid(point, grid)), over };
  const [port] = portsOf(over, scale)
    .map(({ part, point: at }) => ({ part, away: distance(at, point) }))
    .filter(({ away }) => away <= near)
    .toSorted((a, b) => a.away - b.away);
  return {
    end: endAt(over.shape.id, port?.part ?? heightOn(over, pointOnGrid(point, grid))),
    over,
  };
}
