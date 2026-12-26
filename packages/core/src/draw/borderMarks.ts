/** The line around a shape, where it is not the usual one. */
import type { Wide } from '../border';
import { mark, type Mark } from '../canvas/marks';
import type { Size } from '../canvas/view';
import type { Look } from '../model';
import type { Radii } from '../shapes/form';
import { CLOSE, curve, jump, line, open, pathText, ROUND, type Path } from '../shapes/path';
import { BORDER } from './fading';
import { cutTo } from './pictureMarks';
import { pen } from './thingParts';

/** With the ends and the corners that it is told to have. */
export const nibOf = (look: Look): Mark['attrs'] => ({
  ...pen(look),
  'stroke-linecap': look.border?.cap,
  'stroke-linejoin': look.border?.join ?? 'round',
});
/** All of the sheet around a shape but the form itself. A line is never as wide as that. */
const FAR = '10000';
const around = (d: string): string => `M-${FAR} -${FAR}H${FAR}V${FAR}H-${FAR}Z${d}`;

/** On one side of the edge: twice as wide, with the half on the other side cut off. */
function onSide(d: string, look: Look): Mark[] {
  const { strokeWidth, border } = look;
  const both = mark('path', { d, fill: 'none', ...nibOf(look), 'stroke-width': strokeWidth * 2 });
  return border?.place === 'inside' ? cutTo(d, [both]) : cutTo(around(d), [both], 'evenodd');
}

const NONE: Wide = { top: 0, right: 0, bottom: 0, left: 0 };
const times = ({ top, right, bottom, left }: Wide, by: number): Wide => ({
  top: top * by,
  right: right * by,
  bottom: bottom * by,
  left: left * by,
});
const round = (radius: number, more: number): number =>
  radius === 0 ? 0 : Math.max(0, radius + more);
/** A rectangle with a radius at each corner, on each side so much farther out. */
function grown({ width, height }: Size, radii: Radii, by: Wide): Path {
  const [x, y, right, bottom] = [-by.left, -by.top, width + by.right, height + by.bottom];
  // One that lines leave no room for is only a point
  if (right <= x || bottom <= y) return [];
  const [a, b, c, d] = radii;
  const [ax, ay, bx, by1] = [
    round(a, by.left),
    round(a, by.top),
    round(b, by.right),
    round(b, by.top),
  ];
  const [cx, cy, dx, dy] = [
    round(c, by.right),
    round(c, by.bottom),
    round(d, by.left),
    round(d, by.bottom),
  ];
  const k = 1 - ROUND;
  return [
    jump(x + ax, y),
    line(right - bx, y),
    curve(right - bx * k, y, right, y + by1 * k, right, y + by1),
    line(right, bottom - cy),
    curve(right, bottom - cy * k, right - cx * k, bottom, right - cx, bottom),
    line(x + dx, bottom),
    curve(x + dx * k, bottom, x, bottom - dy * k, x, bottom - dy),
    line(x, y + ay),
    curve(x, y + ay * k, x + ax * k, y, x + ax, y),
    CLOSE,
  ];
}
/** Where the line lies, from the edge outwards and inwards, in parts of its width. */
const REACH = { inside: [0, 1], center: [0.5, 0.5], outside: [1, 0] } as const;

/** Dashes on each side by itself. */
function dashed(size: Size, look: Look, sides: Wide): Mark[] {
  const { width: w, height: h } = size;
  const [out, inwards] = REACH[look.border?.place ?? 'center'];
  const by = (out - inwards) / 2;
  const { top, right, bottom, left } = sides;
  const lines: (readonly [number, Path])[] = [
    [top, open([0, -top * by], [w, -top * by])],
    [right, open([w + right * by, 0], [w + right * by, h])],
    [bottom, open([w, h + bottom * by], [0, h + bottom * by])],
    [left, open([-left * by, h], [-left * by, 0])],
  ];
  return lines
    .filter(([strokeWidth]) => strokeWidth > 0)
    .map(([strokeWidth, path]) =>
      mark('path', { d: pathText(path), fill: 'none', ...nibOf({ ...look, strokeWidth }) }),
    );
}
/** A width for each side of a rectangle: what lies between two of them. */
function sided(size: Size, radii: Radii, look: Look, sides: Wide): Mark[] {
  if (look.dash.length > 0) return dashed(size, look, sides);
  const [out, inwards] = REACH[look.border?.place ?? 'center'];
  const all = { ...NONE, ...sides };
  const d = pathText([
    ...grown(size, radii, times(all, out)),
    ...grown(size, radii, times(all, -inwards)),
  ]);
  return [mark('path', { d, fill: look.stroke, 'fill-rule': 'evenodd' }, [], BORDER)];
}

type Outline = {
  readonly d: string;
  readonly size: Size;
  /** Only for a rectangle. */
  readonly radii: Radii | undefined;
};
/** The marks of a line that cannot be drawn with the form, or nothing where it can. */
export function borderMarks({ d, size, radii }: Outline, look: Look): Mark[] | undefined {
  const { border, stroke, strokeWidth } = look;
  if (border === undefined || stroke === undefined) return undefined;
  if (border.sides !== undefined && radii !== undefined)
    return sided(size, radii, look, border.sides);
  // An open line has no inside
  if (border.place === undefined || strokeWidth === 0 || !d.endsWith('Z')) return undefined;
  return onSide(d, look);
}
