/** The line around a shape, where it is not the usual one. */
import { isByHand, longestTip, type Wide } from '../border';
import { boxAround, cornersOf, type Box } from '../canvas/geometry';
import { mark, tidy, type Mark } from '../canvas/marks';
import type { Size } from '../canvas/view';
import { shownOf } from '../layered';
import type { Look } from '../model';
import type { Paint } from '../paint';
import { combined } from '../shapes/combine';
import { waysOfPath } from '../shapes/dividing';
import type { Radii } from '../shapes/form';
import { boundsOfWay, pathOfWay, type Way } from '../shapes/knots';
import { lineForm } from '../shapes/lineForm';
import {
  CLOSE,
  curve,
  flattened,
  jump,
  line,
  mapped,
  open,
  pathText,
  ROUND,
  type Path,
} from '../shapes/path';
import { BORDER } from './fading';
import { handLine } from './handLine';
import { paintMarks } from './paintMarks';
import { cutTo } from './pictureMarks';
import { pen } from './thingParts';

/** With the ends and the corners that it is told to have. */
export const nibOf = (look: Look): Mark['attrs'] => ({
  ...pen(look),
  'stroke-linecap': look.border?.cap,
  'stroke-linejoin': look.border?.join ?? 'round',
  'stroke-miterlimit': longestTip(look.border),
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
/** What lies between two rectangles, where the line has a width for each side. */
function between(size: Size, radii: Radii, look: Look, sides: Wide): [Path, Path] {
  const [out, inwards] = REACH[look.border?.place ?? 'center'];
  const all = { ...NONE, ...sides };
  return [grown(size, radii, times(all, out)), grown(size, radii, times(all, -inwards))];
}
function sided(size: Size, radii: Radii, look: Look, sides: Wide): Mark[] {
  if (look.dash.length > 0) return dashed(size, look, sides);
  const both = between(size, radii, look, sides);
  // Where a side has no line, one edge lies on the other, which a graphics card draws as a thin line
  const isWhole = Object.values({ ...NONE, ...sides }).every((side) => side > 0);
  const way = isWhole ? undefined : combined(both, 'subtract');
  const d = pathText(way === undefined ? both.flat() : pathOfWay(way));
  return [mark('path', { d, fill: look.stroke, 'fill-rule': 'evenodd' }, [], BORDER)];
}

type Outline = {
  readonly form: Path;
  readonly d: string;
  readonly size: Size;
  /** Only for a rectangle. */
  readonly radii: Radii | undefined;
};
/** The marks of a line that cannot be drawn with the form, or nothing where it can. */
export function borderMarks({ form, d, size, radii }: Outline, look: Look): Mark[] | undefined {
  const { border, stroke, strokeWidth } = look;
  if (border === undefined || stroke === undefined) return undefined;
  if (isByHand(border)) {
    const drawn = mark('path', { d: pathText(handLine(form, look)), fill: stroke }, [], BORDER);
    if (border.place === undefined || !d.endsWith('Z')) return [drawn];
    return border.place === 'inside' ? cutTo(d, [drawn]) : cutTo(around(d), [drawn], 'evenodd');
  }
  if (border.sides !== undefined && radii !== undefined)
    return sided(size, radii, look, border.sides);
  // An open line has no inside
  if (border.place === undefined || strokeWidth === 0 || !d.endsWith('Z')) return undefined;
  return onSide(d, look);
}

/** A line drawn by hand, as points. */
export function handForm(path: Path, look: Look): Way | undefined {
  const way = waysOfPath(handLine(path, look));
  const place = path.at(-1)?.by === 'close' ? look.border?.place : undefined;
  if (way === undefined || place === undefined) return way;
  return combined([pathOfWay(way), path], place === 'inside' ? 'intersect' : 'subtract');
}
/** The whole line as a filled form. */
function formed({ form, size, radii }: Omit<Outline, 'd'>, look: Look): Way | undefined {
  if (isByHand(look.border)) return handForm(form, look);
  const sides = look.border?.sides;
  if (sides !== undefined && radii !== undefined)
    return combined(between(size, radii, look, sides), 'subtract');
  const way = waysOfPath(form);
  return way && lineForm(way, look);
}
export type Inked = { readonly path: Path; readonly box: Box };
export const inkedWay = (way: Way): Inked => ({ path: pathOfWay(way), box: boundsOfWay(way) });
/** A line drawn by hand, as it is: chalk has thousands of grains, which take seconds to be made points. */
export function inkedHand(form: Path, look: Look): Inked | undefined {
  const path = handLine(form, look);
  const box = boxAround(flattened(path));
  return box && { path, box };
}
/** The box that paints over forms go through. */
export const areaOf = (forms: readonly Inked[]): Box | undefined =>
  boxAround(forms.flatMap((form) => cornersOf(form.box)));
/** The paints within forms, from one side of the box around all of them to the other. */
export function paintedIn(paints: readonly Paint[], forms: readonly Inked[]): Mark[] {
  const box = areaOf(forms);
  if (box === undefined) return [];
  const { x, y, ...size } = box;
  const inside = forms.flatMap(({ path }) =>
    paintMarks(paints, size, pathText(mapped(path, (at) => ({ x: at.x - x, y: at.y - y })))),
  );
  return [mark('g', { transform: `translate(${String(tidy(x))} ${String(tidy(y))})` }, inside)];
}
/** All that has the color of the line. */
export function borderInk(outline: Omit<Outline, 'd'>, look: Look): Inked[] {
  if (look.stroke === undefined || look.strokeWidth === 0) return [];
  const { border } = look;
  const isWhole = isByHand(border) && border?.place === undefined;
  const way = isWhole ? undefined : formed(outline, look);
  const inked = isWhole ? inkedHand(outline.form, look) : way && inkedWay(way);
  return inked === undefined ? [] : [inked];
}
/** What lies over the color of the line. It goes through the box of the line, not only through that of the shape. */
export function borderPaints(outline: Omit<Outline, 'd'>, look: Look): Mark[] {
  const paints = shownOf(look.border?.paints);
  return paints === undefined ? [] : paintedIn(paints, borderInk(outline, look));
}
