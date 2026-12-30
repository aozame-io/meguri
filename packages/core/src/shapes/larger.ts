/** Shapes and lines that are drawn with larger or smaller lines, letters, corners and room between. */
import type { Point } from '../canvas/geometry';
import { tidy } from '../canvas/marks';
import type { End, Line, Look, RichText, Shape, TextLook } from '../model';
import type { Paint } from '../paint';
import type { Sides } from '../stack';
import { FLOW_LENGTHS } from '../textFlow';
import { CORNER_RADII, lengthsIn } from './form';
import { formOf } from './forms';
import { isLane, paramsOf, titleOf } from './lanes';
import { drawnSize } from './place';

/** Changes the numbers with these names, where there are some. */
function times<T extends object>(from: T, by: number, ...names: readonly (keyof T)[]): T {
  const next = { ...from };
  names.forEach((name) => {
    const value = from[name];
    if (typeof value === 'number') Object.assign(next, { [name]: tidy(value * by) });
  });
  return next;
}
const sides = (all: Sides, by: number): Sides => times(all, by, 'top', 'right', 'bottom', 'left');
/** The change for a part that may be left out. */
const change = <T>(name: string, from: T | undefined, to: (from: T) => T) =>
  from === undefined ? {} : { [name]: to(from) };

const paintsBy = (all: readonly Paint[], by: number): Paint[] =>
  all.map((paint) =>
    times(paint.fit === 'tile' ? { scale: 1, ...paint } : paint, by, 'gap', 'size', 'scale'),
  );
const lookBy = (look: Look, by: number): Look => ({
  ...times(look, by, 'strokeWidth'),
  ...(look.dashStays === true ? { dash: look.dash.map((length) => tidy(length * by)) } : {}),
  ...change('border', look.border, (border) => ({
    ...border,
    ...change('sides', border.sides, (all) => sides(all, by)),
    ...change('waver', border.waver, ({ far, often }) => ({ far: far * by, often: often * by })),
    ...change('paints', border.paints, (all) => paintsBy(all, by)),
  })),
  ...change('shade', look.shade, (shade) => times(shade, by, 'x', 'y', 'blur')),
  ...change('effects', look.effects, (all) =>
    all.map((effect) => times(effect, by, 'x', 'y', 'blur', 'spread', 'until', 'depth')),
  ),
  ...change('paints', look.paints, (all) => paintsBy(all, by)),
  ...change('sketch', look.sketch, (sketch) => times(sketch, by, 'gap', 'weight')),
});
const lettersBy = (look: TextLook, by: number): TextLook => ({
  ...times(look, by, 'size', 'letterSpacing', ...FLOW_LENGTHS),
  inset: sides(look.inset, by),
});
const textBy = (text: RichText, by: number): RichText => text.map((run) => times(run, by, 'size'));

/** The numbers of the form that are lengths. What it only takes for itself is said from now on. */
function paramsBy(shape: Shape, by: number): Shape['params'] {
  const params = paramsOf(shape);
  const [width, height] = drawnSize(shape, shape.box);
  const lengths = lengthsIn(() => {
    const { outline, on, inside } = formOf(shape.shape);
    outline(width, height, params);
    on?.(width, height, params);
    inside?.(width, height, params);
    if (isLane(shape)) titleOf(width, height, params);
  });
  const said = Object.fromEntries(
    Array.from(lengths, ([name, length]) => [name, tidy(length * by)]),
  );
  const isRound = shape.look.rounded && params['absoluteArcSize'] === 1;
  const more = isRound ? { arcSize: tidy((params['arcSize'] ?? 20) * by) } : {};
  return {
    ...times(shape.params, by, 'perimeterSpacing', 'markerSize', ...CORNER_RADII),
    ...said,
    ...more,
  };
}

/** A shape with all that it is drawn with so many times as large, and its box as it was. */
export const shapeBy = (shape: Shape, by: number): Shape => ({
  ...shape,
  text: textBy(shape.text, by),
  look: lookBy(shape.look, by),
  textLook: lettersBy(shape.textLook, by),
  params: paramsBy(shape, by),
  ...change('otherSize', shape.otherSize, ({ width, height }) => ({
    width: width * by,
    height: height * by,
  })),
  ...change('small', shape.small, (small) => times(small, by, 'width', 'height')),
  ...change('stack', shape.stack, (stack) => ({
    ...times(stack, by, 'gap', 'lineGap'),
    padding: sides(stack.padding, by),
  })),
  ...change('sizing', shape.sizing, (sizing) =>
    times(sizing, by, 'leastWidth', 'mostWidth', 'leastHeight', 'mostHeight'),
  ),
  ...change('ordering', shape.ordering, (ordering) => times(ordering, by, 'gap')),
  ...change('repeats', shape.repeats, (repeats) =>
    repeats.how === 'ring' ? times(repeats, by, 'radius') : times(repeats, by, 'gapX', 'gapY'),
  ),
  ...change('tilt', shape.tilt, (tilt) => times(tilt, by, 'depth', 'camera')),
  ...change('columns', shape.columns, (columns) => times(columns, by, 'gap', 'margin')),
  ...change('rows', shape.rows, (rows) => times(rows, by, 'gap', 'margin')),
  ...change('squares', shape.squares, (size) => tidy(size * by)),
});
/** The same for a line, whose points stay. */
export const lineBy = (line: Line, by: number): Line => ({
  ...line,
  text: textBy(line.text, by),
  look: lookBy(line.look, by),
  textLook: lettersBy(line.textLook, by),
  start: times(line.start, by, 'size'),
  end: times(line.end, by, 'size'),
  textAt: { x: line.textAt.x, y: line.textAt.y * by },
  textBy: { x: line.textBy.x * by, y: line.textBy.y * by },
  ...change('apart', line.apart, (apart) => times(apart, by, 'from', 'to')),
  ...change('flow', line.flow, (flow) => times(flow, by, 'size')),
  ...change('jump', line.jump, (jump) => times(jump, by, 'size')),
  ...change('body', line.body, (body) =>
    body.as === 'arrow'
      ? times(body, by, 'width', 'start', 'end')
      : 'width' in body
        ? times(body, by, 'width')
        : body,
  ),
});
/** The points of a line put somewhere else. */
export const lineThrough = (line: Line, put: (point: Point) => Point): Line => {
  const end = (one: End): End =>
    one.point === undefined ? one : { ...one, point: put(one.point) };
  return { ...line, from: end(line.from), to: end(line.to), via: line.via.map(put) };
};
