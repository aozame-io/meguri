/** What one thing of a page looks like, as marks. */
import { add, type Box, type Point } from '../canvas/geometry';
import { mark, tidy, type Mark } from '../canvas/marks';
import { addressOf } from '../file/address';
import { arrowAt } from '../lines/arrows';
import { besideLine } from '../lines/route';
import type { About, Line, Look, Shape, Sketch } from '../model';
import type { Part, Pen } from '../shapes/form';
import { canRound, formOf, isBare, radiusOf } from '../shapes/forms';
import { pathOfWay, sizedWay } from '../shapes/knots';
import { isLane, laneRadius, paramsOf } from '../shapes/lanes';
import { pathText, rounded, type Path } from '../shapes/path';
import { asRuled, drawnSize, settled, textBox, type Edge, type Placed } from '../shapes/place';
import type { Said } from '../shapes/saying';
import { TABLE } from '../shapes/tables';
import type { Colors } from './dark';
import { flowingDashes, flowMarks } from './flow';
import { gradientId, gradientMark } from './gradient';
import { hopping, linePath } from './hops';
import { laneMarks } from './laneMarks';
import { pictureMarks } from './pictureMarks';
import { shadowMarks, withShadow } from './shadow';
import { sketched } from './sketch';
import { tableMarks } from './tableMarks';
import type { Measure } from './text';
import { boxText, lineText } from './textMarks';

export type DrawOptions = {
  readonly measure: Measure;
  /** For the screen: with what a pointer can hit, and the ids to know it by. */
  readonly live: boolean;
  /** The colors for the paper it is drawn on. */
  readonly colors?: Colors | undefined;
};

const dashes = ({ dash, strokeWidth }: Edge): string | undefined =>
  dash.length === 0
    ? undefined
    : dash.map((length) => String(tidy(length * Math.max(1, strokeWidth)))).join(' ');

const pen = (look: Edge): Mark['attrs'] => ({
  stroke: look.stroke ?? 'none',
  'stroke-width': look.strokeWidth,
  'stroke-dasharray': dashes(look),
  'stroke-linejoin': 'round',
});

/** The look with what the form itself says of a line. */
const penned = (look: Look, own: Pen | undefined): Look =>
  own === undefined
    ? look
    : {
        ...look,
        strokeWidth: own.exact ?? look.strokeWidth * (own.wide ?? 1),
        dash: own.dash ?? look.dash,
      };

const partMark = ({ path, as, pen: nib, own }: Part, shapeLook: Look, paper: string): Mark[] => {
  const d = pathText(path);
  const look = penned({ ...shapeLook, stroke: own?.stroke ?? shapeLook.stroke }, nib);
  const [fill, opacity] = [own?.fill ?? paper, own?.opacity];
  if (as === 'ink') return [mark('path', { d, fill: 'none', opacity, ...pen(look) })];
  if (as === 'plain') return [mark('path', { d, fill, opacity })];
  if (as === 'solid') return [mark('path', { d, fill: look.stroke ?? 'none', ...pen(look) })];
  return [
    mark('path', { d, fill, opacity, ...pen(look) }),
    ...(as === 'shade' ? [mark('path', { d, fill: '#000000', 'fill-opacity': 0.06 })] : []),
  ];
};

/** The outline of a shape, from the corner of its box. */
export function shapePath({ shape, box }: Placed): Path {
  const [width, height] = drawnSize(shape, box);
  const params = paramsOf(shape);
  const outline = formOf(shape.shape).outline(width, height, params);
  const isRound = shape.look.rounded && canRound(shape.shape);
  return settled(
    shape,
    box,
    isRound
      ? rounded(outline, (isLane(shape) ? laneRadius : radiusOf)(width, height, params))
      : outline,
  );
}

export function transformOf({ box, rotation }: Placed): string {
  const [x, y] = [String(tidy(box.width / 2)), String(tidy(box.height / 2))];
  const turn = rotation === 0 ? '' : ` rotate(${String(tidy(rotation))} ${x} ${y})`;
  return `translate(${String(tidy(box.x))} ${String(tidy(box.y))})${turn}`;
}
/** The mark of a shape that is only at another place. */
export const movedMark = (before: Mark, placed: Placed): Mark => ({
  ...before,
  attrs: { ...before.attrs, transform: transformOf(placed) },
});

/** What comes up while a pointer rests on a thing: its tooltip, and in the editor else its data. */
function tooltipMarks(
  { tooltip, data = [] }: About,
  said: Said | undefined,
  live: boolean,
): Mark[] {
  const known = live ? data.map(({ name, value }) => `${name}: ${value}`).join('\n') : '';
  const words = said?.tooltip ?? tooltip ?? known;
  return words === '' ? [] : [mark('title', {}, [words])];
}
/** In a file, a thing with a link is one that can be clicked. */
const linked = (made: Mark, link: string | undefined, live: boolean): Mark => {
  const address = live ? undefined : addressOf(link);
  if (address === undefined) return made;
  return mark('a', { href: address, target: '_blank', rel: 'noopener' }, [made], made.key);
};

/** As they are, or as a hand draws them. */
function inStyle(marks: Mark[], { id, kind, look }: Shape | Line, live: boolean): Mark[] {
  const { sketch, strokeWidth } = look;
  if (sketch === undefined) return marks;
  // The sign at the end of a line is too small to be hatched
  const now: Sketch = kind === 'line' ? { ...sketch, fill: 'solid' } : sketch;
  return sketched(marks, { sketch: now, wide: strokeWidth, id, live });
}

export function shapeMark(at: Placed, { measure, live }: DrawOptions): Mark {
  const placed = asRuled(at);
  const { shape, box, said } = placed;
  const { look } = shape;
  const { width, height } = box;
  const size = drawnSize(shape, box);
  const hasGradient = look.fill !== undefined && look.gradient !== undefined;
  // Drawn with the pen, it is hit where it is seen, not in the whole of its box
  const edge = shape.way && settled(shape, box, pathOfWay(sizedWay(shape.way, ...size)));
  const fill = hasGradient ? `url(#${gradientId(look)})` : (look.fill ?? 'none');
  const d = pathText(shapePath(placed));
  const hasNoOutline = isBare(shape.shape);
  const isLine = shape.shape === 'line';
  const isInTable = shape.shape === TABLE || placed.edges !== undefined;
  const on = isInTable ? [] : (formOf(shape.shape).on?.(...size, paramsOf(shape)) ?? []);
  const parts = on.flatMap((part) =>
    partMark({ ...part, path: settled(shape, box, part.path) }, look, fill),
  );
  const forms: Mark[] = [
    ...tooltipMarks(shape, said, live),
    ...(hasGradient ? [gradientMark(look)] : []),
    ...(look.shadow && (!hasNoOutline || (edge !== undefined && look.fill !== undefined))
      ? shadowMarks(look, edge === undefined ? d : pathText(edge), box)
      : []),
    ...(live && edge !== undefined
      ? [
          mark('path', {
            d: pathText(edge),
            fill: look.fill === undefined ? 'none' : 'transparent',
            stroke: 'transparent',
            'stroke-width': Math.max(12, look.strokeWidth),
            'pointer-events': look.fill === undefined ? 'stroke' : 'all',
          }),
        ]
      : []),
    ...(live && edge === undefined && (hasNoOutline || isLine)
      ? [
          mark('rect', {
            x: 0,
            y: isLine ? height / 2 - 6 : 0,
            width,
            height: isLine ? 12 : height,
            fill: 'transparent',
            // What lies in a group is hit, not the group
            'pointer-events': shape.shape === 'group' ? 'none' : 'all',
          }),
        ]
      : []),
    ...(isInTable
      ? tableMarks(placed, { fill, live, pen })
      : isLane(shape)
        ? laneMarks(placed, { fill, pen: pen(look), live })
        : []),
    ...(hasNoOutline || isInTable || isLane(shape)
      ? []
      : [
          mark('path', {
            d,
            fill: isLine ? 'none' : fill,
            ...pen(penned(look, formOf(shape.shape).pen?.(paramsOf(shape)))),
            'pointer-events': live && !isLine ? 'all' : undefined,
          }),
        ]),
    ...parts,
  ];
  const children: Mark[] = [
    ...inStyle(forms, shape, live),
    ...(shape.image === undefined ? [] : framed(shape, box, { d, fill, live })),
    ...boxText(said?.text ?? shape.text, shape.textLook, textBox(placed), measure),
  ];
  const made = mark(
    'g',
    {
      transform: transformOf(placed),
      opacity: look.opacity === 1 ? undefined : look.opacity,
      'data-thing': live ? shape.id : undefined,
    },
    children,
    shape.id,
  );
  return linked(made, shape.link, live);
}

/** A picture with what is behind it, its border and its shadow. In other shapes these belong to the form. */
function framed(
  shape: Shape,
  size: Box,
  { d, fill, live }: { d: string; fill: string; live: boolean },
): Mark[] {
  const { look } = shape;
  const { width, height } = size;
  const edge = look.rounded && canRound(shape.shape) ? d : undefined;
  const picture = pictureMarks(shape, { width, height }, edge);
  if (shape.shape !== 'image') return picture;
  const all = [
    ...(look.fill === undefined ? [] : inStyle([mark('path', { d, fill })], shape, live)),
    ...picture,
    ...(look.stroke === undefined
      ? []
      : inStyle([mark('path', { d, fill: 'none', ...pen(look) })], shape, live)),
  ];
  return look.shadow ? withShadow(all, look, size) : all;
}

/** A line with its way, and with what it says when that is not what is written on it. */
type Drawn = {
  readonly line: Line;
  readonly points: readonly Point[];
  readonly said: Said | undefined;
  readonly ruled?: Line | undefined;
  readonly hops?: readonly Point[] | undefined;
};
export function lineMark(drawnLine: Drawn, { measure, live }: DrawOptions): Mark {
  const { points, said } = drawnLine;
  const line = drawnLine.ruled ?? drawnLine.line;
  const { look } = line;
  const [first, second, last, beforeLast] = [points[0], points[1], points.at(-1), points.at(-2)];
  if (first === undefined || second === undefined || last === undefined || beforeLast === undefined)
    return mark('g', {}, [], line.id);
  const start = arrowAt(line.start, first, second, look.strokeWidth);
  const end = arrowAt(line.end, last, beforeLast, look.strokeWidth);
  const drawn = [start?.line ?? first, ...points.slice(1, -1), end?.line ?? last];
  const path = linePath(drawn, line);
  const d = pathText(path);
  const { jump } = line;
  const hops = drawnLine.hops ?? [];
  const ink = look.stroke ?? 'none';
  const way = mark('path', {
    d: jump === undefined ? d : pathText(hopping(path, hops, jump, look.strokeWidth)),
    fill: 'none',
    ...pen(look),
    ...flowingDashes(line.flow, dashes(look)),
  });
  const arrows = [
    { arrow: start, filled: line.start.filled },
    { arrow: end, filled: line.end.filled },
  ].flatMap(({ arrow, filled }) =>
    arrow === undefined
      ? []
      : [
          mark('path', {
            d: pathText(arrow.path),
            fill: arrow.fills ? (filled ? ink : '#ffffff') : 'none',
            stroke: ink,
            'stroke-width': look.strokeWidth,
            'stroke-linejoin': 'round',
          }),
        ],
  );
  const spot = add(besideLine(points, line.textAt), line.textBy);
  const made = mark(
    'g',
    {
      opacity: look.opacity === 1 ? undefined : look.opacity,
      'data-thing': live ? line.id : undefined,
    },
    [
      ...tooltipMarks(line, said, live),
      ...(live
        ? [
            mark('path', {
              d,
              fill: 'none',
              stroke: 'transparent',
              'stroke-width': Math.max(12, look.strokeWidth + 8),
              'pointer-events': 'stroke',
            }),
          ]
        : []),
      ...inStyle([way, ...arrows], line, live),
      ...(look.stroke === undefined ? [] : flowMarks(line.flow, d, ink, look.strokeWidth)),
      ...lineText(said?.text ?? line.text, line.textLook, spot, measure),
    ],
    line.id,
  );
  return linked(made, line.link, live);
}
