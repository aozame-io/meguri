/** Makes things larger or smaller with all that is in them and on them: lines, letters, corners and the room between. */
import { add, middle, type Box, type Point } from '../canvas/geometry';
import { tidy } from '../canvas/marks';
import type { Scene } from '../draw/scene';
import type { End, Line, Look, Page, RichText, Shape, TextLook, Thing } from '../model';
import { CORNER_RADII, lengthsIn } from '../shapes/form';
import { formOf } from '../shapes/forms';
import { isLane, paramsOf, titleOf } from '../shapes/lanes';
import { drawnSize, withInner } from '../shapes/place';
import type { Sides } from '../stack';
import { topmost } from './copies';
import type { Editor } from './editor';
import { patched } from './edits';
import { placedAt } from './sizes';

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

const lookBy = (look: Look, by: number): Look => ({
  ...times(look, by, 'strokeWidth'),
  ...(look.dashStays === true ? { dash: look.dash.map((length) => tidy(length * by)) } : {}),
  ...change('border', look.border, (border) => ({
    ...border,
    ...change('sides', border.sides, (all) => sides(all, by)),
  })),
  ...change('shade', look.shade, (shade) => times(shade, by, 'x', 'y', 'blur')),
  ...change('effects', look.effects, (all) =>
    all.map((effect) => times(effect, by, 'x', 'y', 'blur', 'spread')),
  ),
  ...change('paints', look.paints, (all) => all.map((paint) => times(paint, by, 'gap', 'size'))),
  ...change('sketch', look.sketch, (sketch) => times(sketch, by, 'gap', 'weight')),
});
const lettersBy = (look: TextLook, by: number): TextLook => ({
  ...times(look, by, 'size', 'letterSpacing', 'paragraphGap'),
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

const shapeBy = (shape: Shape, by: number): Shape => ({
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
  ...change('columns', shape.columns, (columns) => times(columns, by, 'gap', 'margin')),
  ...change('rows', shape.rows, (rows) => times(rows, by, 'gap', 'margin')),
  ...change('squares', shape.squares, (size) => tidy(size * by)),
});
const lineBy = (line: Line, by: number): Line => ({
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
const lineThrough = (line: Line, put: (point: Point) => Point): Line => {
  const end = (one: End): End =>
    one.point === undefined ? one : { ...one, point: put(one.point) };
  return { ...line, from: end(line.from), to: end(line.to), via: line.via.map(put) };
};

export type Growing = { readonly from: Box; readonly to: Box };
/** How many times as large it is afterwards. */
const growthOf = ({ from, to }: Growing): number =>
  from.width > 0 ? to.width / from.width : from.height > 0 ? to.height / from.height : 1;

/** The page with the things as much larger as the one box is than the other, and where that has them. */
export function scaledWhole(
  page: Page,
  { family, placed, lines }: Scene,
  ids: readonly string[],
  growing: Growing,
): Page {
  const by = growthOf(growing);
  if (by === 1 || !(by > 0)) return page;
  const { from, to } = growing;
  const tops = new Set(topmost(page, ids));
  /** Where a point of the sheet is then, seen from a corner that stays. */
  const put = (corner: Point) => (point: Point) => ({
    x: to.x + (point.x + corner.x - from.x) * by - corner.x,
    y: to.y + (point.y + corner.y - from.y) * by - corner.y,
  });
  const boxes = new Map<string, Box>();
  tops.forEach((id) => {
    const at = placed.get(id)?.box;
    if (at === undefined) return;
    const corner = put({ x: 0, y: 0 })(at);
    boxes.set(id, { ...corner, width: at.width * by, height: at.height * by });
  });
  const grown = patched(page, withInner(family, tops), (thing): Thing => {
    if (thing.kind === 'layer') return thing;
    const isTop = tops.has(thing.id);
    if (thing.kind === 'line') {
      const corner = lines.get(thing.id)?.origin ?? { x: 0, y: 0 };
      const within = (point: Point): Point => ({ x: point.x * by, y: point.y * by });
      return lineThrough(lineBy(thing, by), isTop ? put(corner) : within);
    }
    const { x, y, width, height } = thing.box;
    const size = { width: width * by, height: height * by };
    if (!isTop) return { ...shapeBy(thing, by), box: { x: x * by, y: y * by, ...size } };
    // It grows around its middle at first, and is put in its place after that
    const corner = add(middle(thing.box), { x: -size.width / 2, y: -size.height / 2 });
    return { ...shapeBy(thing, by), box: { ...corner, ...size } };
  });
  return placedAt(grown, boxes);
}

/** As much larger or smaller as somebody would want at once. */
const MOST_TIMES = 100;
export function scaleCommands(editor: Editor) {
  return {
    /** Whether the handles take along what the things are drawn with. */
    isScaling: (): boolean => editor.state().tool === 'scale',
    /** Switches that on or off. */
    scaleWith(on: boolean): void {
      editor.set({ tool: on ? 'scale' : 'select' });
    },
    /** Makes what is chosen so many times as large. Its upper left corner stays. */
    scaleBy(factor: number): void {
      const from = editor.bounds(editor.selection());
      if (from === undefined || !(factor >= 1 / MOST_TIMES && factor <= MOST_TIMES)) return;
      const to = { ...from, width: from.width * factor, height: from.height * factor };
      editor.edit((page) => scaledWhole(page, editor.scene(), editor.selection(), { from, to }));
    },
  };
}
