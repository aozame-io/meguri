/** The outlines of a shape. Here all is as Visio has it: in inches, from the lower left corner, and upwards. */
import type { Point } from '../canvas/geometry';
import { arcTo, circleThrough, sweep } from '../shapes/arcs';
import { CLOSE, curve, jump, line, mapped, type Move, type Path } from '../shapes/path';
import { pointsOf } from './nurbs';
import type { Rows, Sheet } from './sheet';

export type Size = { readonly width: number; readonly height: number };
export type Outline = {
  readonly path: Path;
  readonly isFilled: boolean;
  readonly isDrawn: boolean;
};

const lineTo = ({ x, y }: Point): Move => line(x, y);
const near = (a: Point, b: Point): boolean => Math.hypot(a.x - b.x, a.y - b.y) < 1e-4;

/** The numbers in `POLYLINE(…)` and `NURBS(…)`. */
const numbersIn = (formula: string | undefined): number[] => {
  const inside = (formula ?? '').slice((formula ?? '').indexOf('(') + 1).split(')')[0] ?? '';
  return inside.split(',').map(Number).filter(Number.isFinite);
};
/** A number in a list is a part of the side when the list says `0` for it, and else a length. */
const scaled = (kind: number | undefined, side: number): number => (kind === 0 ? side : 1);

const around = (value: number): number => ((value % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI);
/** An arc through a point, on an ellipse whose axes are turned by `angle` and are to each other as `ratio`. */
function ellipticArc(from: Point, by: Point, to: Point, angle: number, ratio: number): Move[] {
  const [cos, sin] = [Math.cos(angle), Math.sin(angle)];
  // Where the ellipse is a circle
  const flat = ({ x, y }: Point): Point => ({
    x: (x * cos + y * sin) / ratio,
    y: y * cos - x * sin,
  });
  const [a, b, c] = [flat(from), flat(by), flat(to)];
  const middle = circleThrough(a, b, c);
  if (middle === undefined) return [lineTo(to)];
  const radius = Math.hypot(a.x - middle.x, a.y - middle.y);
  const turnOf = (point: Point): number => Math.atan2(point.y - middle.y, point.x - middle.x);
  const [start, whole] = [turnOf(a), around(turnOf(c) - turnOf(a))];
  const isForward = around(turnOf(b) - start) <= whole;
  const center = {
    x: middle.x * ratio * cos - middle.y * sin,
    y: middle.x * ratio * sin + middle.y * cos,
  };
  return sweep(center, { x: radius * ratio, y: radius }, (angle * 180) / Math.PI, {
    from: start,
    by: isForward ? whole : whole - 2 * Math.PI,
  });
}

/** An arc that is `bow` away from the straight way in its middle. */
function bowed(from: Point, to: Point, bow: number): Move[] {
  const long = Math.hypot(to.x - from.x, to.y - from.y);
  if (Math.abs(bow) < 1e-6 || long < 1e-9) return [lineTo(to)];
  const radius = (long * long) / (8 * Math.abs(bow)) + Math.abs(bow) / 2;
  return arcTo(
    from,
    { rx: radius, ry: radius, turn: 0, large: Math.abs(bow) > long / 2, clockwise: bow > 0 },
    to,
  );
}

function wholeEllipse(row: Rows): Move[] {
  const center = { x: row.number('X'), y: row.number('Y') };
  const [a, c] = [
    { x: row.number('A') - center.x, y: row.number('B') - center.y },
    { x: row.number('C') - center.x, y: row.number('D') - center.y },
  ];
  const size = { x: Math.hypot(a.x, a.y), y: Math.hypot(c.x, c.y) };
  const turn = (Math.atan2(a.y, a.x) * 180) / Math.PI;
  return [
    jump(center.x + a.x, center.y + a.y),
    ...sweep(center, size, turn, { from: 0, by: 2 * Math.PI }),
    CLOSE,
  ];
}

function nurbs(row: Rows, from: Point, to: Point, { width, height }: Size): Move[] {
  const [last = 0, degree = 3, kindX, kindY, ...rest] = numbersIn(row.text('E'));
  const [wide, high] = [scaled(kindX, width), scaled(kindY, height)];
  const controls = [{ ...from, weight: row.number('D', 1) }];
  const knots = [row.number('C')];
  for (let i = 0; i + 3 < rest.length; i += 4) {
    const [x = 0, y = 0, knot = 0, weight = 1] = rest.slice(i, i + 4);
    controls.push({ x: x * wide, y: y * high, weight });
    knots.push(knot);
  }
  controls.push({ ...to, weight: row.number('B', 1) });
  knots.push(row.number('A'), last);
  return pointsOf(controls, knots, degree).map(lineTo);
}

function polyline(row: Rows, to: Point, { width, height }: Size): Move[] {
  const [kindX, kindY, ...rest] = numbersIn(row.text('A'));
  const [wide, high] = [scaled(kindX, width), scaled(kindY, height)];
  const moves: Move[] = [];
  for (let i = 0; i + 1 < rest.length; i += 2)
    moves.push(line((rest[i] ?? 0) * wide, (rest[i + 1] ?? 0) * high));
  return [...moves, lineTo(to)];
}

/** The moves of a row, from where the one before ended. */
function movesOf(row: Rows, from: Point, size: Size): Move[] {
  const { number, type } = row;
  // Those with `Rel` before their name count in parts of the box
  const isPart = type.startsWith('Rel');
  const [wide, high] = isPart ? [size.width, size.height] : [1, 1];
  const at = (x: string, y: string): Point => ({ x: number(x) * wide, y: number(y) * high });
  const to = at('X', 'Y');
  switch (isPart ? type.slice(3) : type) {
    case 'MoveTo': {
      return [jump(to.x, to.y)];
    }
    case 'ArcTo': {
      return bowed(from, to, number('A'));
    }
    case 'EllipticalArcTo': {
      return ellipticArc(from, at('A', 'B'), to, number('C'), number('D', 1) || 1);
    }
    case 'CubBezTo': {
      const [one, two] = [at('A', 'B'), at('C', 'D')];
      return [curve(one.x, one.y, two.x, two.y, to.x, to.y)];
    }
    case 'QuadBezTo': {
      const one = at('A', 'B');
      const pull = (end: Point): [number, number] => [
        end.x + ((one.x - end.x) * 2) / 3,
        end.y + ((one.y - end.y) * 2) / 3,
      ];
      return [curve(...pull(from), ...pull(to), to.x, to.y)];
    }
    case 'NURBSTo': {
      return nurbs(row, from, to, size);
    }
    case 'PolylineTo': {
      return polyline(row, to, size);
    }
    case 'Ellipse': {
      return wholeEllipse(row);
    }
    case 'InfiniteLine': {
      return [];
    }
    default: {
      return [lineTo(to)];
    }
  }
}

/** The strokes of a path, each from where the pen is put down. */
export function strokesOf(path: Path): Move[][] {
  const strokes: Move[][] = [];
  for (const move of path)
    if (move.by === 'jump' || strokes.length === 0) strokes.push([move]);
    else strokes.at(-1)?.push(move);
  return strokes.filter((stroke) => stroke.length > 1);
}
/** A stroke that comes back to where it began is closed there. */
function closing(stroke: Move[]): Move[] {
  const [first, last] = [stroke[0], stroke.at(-1)];
  if (first === undefined || last === undefined || first.by === 'close' || last.by === 'close')
    return stroke;
  if (stroke.length < 3 || !near(first.to, last.to)) return stroke;
  return last.by === 'line' ? [...stroke.slice(0, -1), CLOSE] : [...stroke, CLOSE];
}

function pathOf(rows: readonly Rows[], size: Size): Path {
  const moves: Move[] = [];
  let at: Point = { x: 0, y: 0 };
  for (const row of rows) {
    if (moves.length === 0 && !/MoveTo|Ellipse$|SplineStart/u.test(row.type))
      moves.push(jump(0, 0));
    for (const move of movesOf(row, at, size)) {
      moves.push(move);
      if (move.by !== 'close') at = move.to;
    }
  }
  return strokesOf(moves).flatMap(closing);
}

/** What is seen of a shape, from the corner of its box at the upper left and downwards, in the units of a drawing. */
export function outlinesOf(sheet: Sheet, size: Size, scale: number): Outline[] {
  return sheet.sections('Geometry').flatMap((section) => {
    const [isFilled, isDrawn] = [section.number('NoFill') !== 1, section.number('NoLine') !== 1];
    if (section.number('NoShow') === 1 || !(isFilled || isDrawn)) return [];
    const path = pathOf(section.rows, size);
    if (path.length === 0) return [];
    const put = ({ x, y }: Point): Point => ({ x: x * scale, y: (size.height - y) * scale });
    return [{ path: mapped(path, put), isFilled, isDrawn }];
  });
}
